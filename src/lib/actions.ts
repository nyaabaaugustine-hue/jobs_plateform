'use server';

import {
  getAiJobRecommendations,
} from '@/ai/flows/ai-job-recommendations';
import {
  moderateJobPost,
} from '@/ai/flows/admin-job-moderation';
import {
  runCareerAssistant as runCareerAssistantFlow,
} from '@/ai/flows/career-assistant-flow';
import { getServerAuth } from './auth-session';
import { rateLimit } from './rate-limit';
import { withTimeout } from './resilience';
import type {
  AiJobRecommendationsInput,
  AiJobRecommendationsOutput,
  ModerateJobPostInput,
  ModerateJobPostOutput,
  CareerAssistantInput,
  CareerAssistantOutput,
} from './ai-types';

/**
 * Checks if a valid Google/Gemini API key is available in the environment.
 */
const checkAiConfig = () => {
  return !!(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY);
};

/**
 * Hard deadline for every Genkit call. AI features are advisory (fail-soft
 * per FAULT_TOLERANCE_PLAN.md §3): a slow model must delay the UI by seconds,
 * not hang it. Call sites already degrade gracefully on error.
 */
const AI_TIMEOUT_MS = 15_000;

export const fetchAiJobRecommendations = async (input: AiJobRecommendationsInput): Promise<AiJobRecommendationsOutput> => {
  if (!checkAiConfig()) {
    console.warn("AI recommendations skipped: API key not set.");
    return {
      shouldRecommend: false,
      recommendedJobs: [],
      skillGapSuggestions: [],
      resumeMatchingScore: 0,
    };
  }

  const auth = await getServerAuth().catch(() => null);
  const limitResult = await rateLimit({
    key: `ai:recommendations:${auth?.user.id ?? 'anon'}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limitResult.success) {
    return {
      shouldRecommend: false,
      recommendedJobs: [],
      skillGapSuggestions: ['Rate limit reached. Please try again in a minute.'],
      resumeMatchingScore: 0,
    };
  }

  try {
    const recommendations = await withTimeout(
      () => getAiJobRecommendations(input),
      AI_TIMEOUT_MS,
      'ai-job-recommendations',
    );
    return recommendations;
  } catch (error) {
    console.error('Error fetching AI job recommendations:', error);
    return {
      shouldRecommend: false,
      recommendedJobs: [],
      skillGapSuggestions: [],
      resumeMatchingScore: 0,
    };
  }
};

export const runJobModeration = async (input: ModerateJobPostInput): Promise<ModerateJobPostOutput> => {
  const auth = await getServerAuth().catch(() => null);
  if (!auth?.isAdmin) {
    return {
      isSpam: false,
      reason: 'Administrator sign-in is required to run AI moderation.',
    };
  }

  if (!checkAiConfig()) {
    console.warn("AI moderation skipped: API key not set.");
    return {
      isSpam: false,
      reason: 'AI moderation is not configured. Please add an API key to enable this feature.',
    };
  }

  const limitResult = await rateLimit({
    key: `ai:moderation:${auth.user.id}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limitResult.success) {
    return {
      isSpam: false,
      reason: 'Moderation rate limit reached. Please wait a moment and try again.',
    };
  }

  try {
    const moderationResult = await withTimeout(
      () => moderateJobPost(input),
      AI_TIMEOUT_MS,
      'ai-job-moderation',
    );
    return moderationResult;
  } catch (error) {
    console.error('Error running job moderation:', error);
    return {
      isSpam: false,
      reason: 'AI moderation failed. Please review manually.',
    };
  }
};

export const runCareerAssistant = async (input: CareerAssistantInput): Promise<CareerAssistantOutput> => {
  if (!checkAiConfig()) {
    return {
      text: "I'm sorry, my career intelligence services are currently being initialized. Please try again in a few moments!",
      suggestedActions: ["Try again later", "Sign In", "Get Started"]
    };
  }

  const auth = await getServerAuth().catch(() => null);
  const limitResult = await rateLimit({
    key: `ai:assistant:${auth?.user.id ?? 'anon'}`,
    limit: 25,
    windowMs: 60_000,
  });
  if (!limitResult.success) {
    return {
      text: 'You have sent several requests in a short time. Please wait a moment before asking another question.',
      suggestedActions: ['Browse Jobs', 'Try again shortly'],
    };
  }

  try {
    return await withTimeout(
      () => runCareerAssistantFlow(input),
      AI_TIMEOUT_MS,
      'ai-career-assistant',
    );
  } catch (error) {
    console.error('Career Assistant error:', error);
    return {
      text: "I'm ready to help you with your career strategy. What area would you like to explore first?",
      suggestedActions: ["Job Search", "CV Optimization", "Interview Prep"]
    };
  }
};
