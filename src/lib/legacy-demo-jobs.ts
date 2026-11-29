import type { Company, Job } from '@/lib/types';

/**
 * Backwards compatibility for the bundled catalogue links (`/jobs/job-1`, ...)
 * that were publicly shared before the board was backed by Postgres.
 *
 * This is the ONLY remaining demo dataset in `src/`. Everything else reads
 * from Neon. New links always use real UUIDs/slugs; these ids are accepted
 * solely so old bookmarks still render, and they cannot accept applications.
 */

const legacyCompanies: Company[] = [
  { id: '1', name: 'mPharma', industry: 'Healthcare', logo: 'company-logo-1' },
  { id: '2', name: 'Hubtel', industry: 'Fintech', logo: 'company-logo-2' },
  { id: '3', name: 'MTN Ghana', industry: 'Telecommunications', logo: 'company-logo-3' },
  { id: '4', name: 'GCB Bank', industry: 'Banking', logo: 'company-logo-4' },
  { id: '5', name: 'Stanbic Bank', industry: 'Banking', logo: 'company-logo-5' },
  { id: '6', name: 'GOIL', industry: 'Oil & Gas', logo: 'company-logo-6' },
  { id: '7', name: 'Vodafone Ghana', industry: 'Telecommunications', logo: 'company-logo-7' },
  { id: '8', name: 'Ecobank Ghana', industry: 'Banking', logo: 'company-logo-8' },
  { id: '9', name: 'KPMG Ghana', industry: 'Consulting', logo: 'company-logo-9' },
].map((company, index) => ({
  ...company,
  location: ['Accra, Ghana', 'Kumasi, Ghana', 'Takoradi, Ghana'][index % 3],
  description: `A leading company in ${company.industry}.`,
  website: `${company.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.com.gh`,
  employerId: `employer-${index + 1}`,
  activeJobs: 0,
  rating: [4.5, 4.8, 4.2, 4.9, 4.6, 4.7, 4.3, 4.4, 4.8][index],
}));

function companyNamed(name: string): Company {
  return legacyCompanies.find((company) => company.name === name)!;
}

const description =
  'We are looking for a talented individual to join our team. This role involves developing and maintaining our core products, collaborating with cross-functional teams to deliver high-quality solutions.';

export const LEGACY_DEMO_JOBS: Job[] = [
  {
    id: 'job-1',
    title: 'Entry Content Writer',
    description,
    company: companyNamed('mPharma'),
    location: 'Accra',
    type: 'Full-time',
    experienceLevel: 'Entry',
    salaryRange: 'GH₵2k - GH₵3k',
    skills: ['React', 'TypeScript', 'Node.js'],
    isUrgent: true,
    postedDate: new Date(Date.now() - 86400000).toISOString(),
    category: 'Technology',
    aiPriorityScore: 86,
  },
  {
    id: 'job-2',
    title: 'Mid-level Market Research',
    description,
    company: companyNamed('Hubtel'),
    location: 'Kumasi',
    type: 'Part-time',
    experienceLevel: 'Mid-level',
    salaryRange: 'GH₵4k - GH₵6k',
    skills: ['TypeScript', 'Node.js', 'Next.js'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 259200000).toISOString(),
    category: 'Marketing',
    aiPriorityScore: 93,
  },
  {
    id: 'job-3',
    title: 'Senior Marketing & Sale',
    description,
    company: companyNamed('MTN Ghana'),
    location: 'Remote',
    type: 'Contract',
    experienceLevel: 'Senior',
    salaryRange: 'GH₵6k - GH₵9k',
    skills: ['Node.js', 'Next.js', 'GraphQL'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 432000000).toISOString(),
    category: 'Design',
    aiPriorityScore: 80,
  },
  {
    id: 'job-4',
    title: 'Entry Customer Help',
    description,
    company: companyNamed('GCB Bank'),
    location: 'Accra',
    type: 'Internship',
    experienceLevel: 'Entry',
    salaryRange: 'GH₵8k - GH₵12k',
    skills: ['Next.js', 'GraphQL', 'Figma'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 604800000).toISOString(),
    category: 'Finance',
    aiPriorityScore: 98,
  },
  {
    id: 'job-5',
    title: 'Entry Finance',
    description,
    company: companyNamed('Stanbic Bank'),
    location: 'Kumasi',
    type: 'Volunteer',
    experienceLevel: 'Entry',
    salaryRange: 'GH₵10k - GH₵15k',
    skills: ['React', 'TypeScript', 'Node.js'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 777600000).toISOString(),
    category: 'Management',
    aiPriorityScore: 75,
  },
  {
    id: 'job-6',
    title: 'Senior Software',
    description,
    company: companyNamed('GOIL'),
    location: 'Remote',
    type: 'Full-time',
    experienceLevel: 'Senior',
    salaryRange: 'GH₵12k - GH₵18k',
    skills: ['TypeScript', 'Node.js', 'Next.js'],
    isUrgent: true,
    postedDate: new Date(Date.now() - 950400000).toISOString(),
    category: 'Software',
    aiPriorityScore: 92,
  },
  {
    id: 'job-7',
    title: 'Entry Human Resource',
    description,
    company: companyNamed('Vodafone Ghana'),
    location: 'Accra',
    type: 'Part-time',
    experienceLevel: 'Entry',
    salaryRange: 'GH₵14k - GH₵21k',
    skills: ['Node.js', 'Next.js', 'GraphQL'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 1123200000).toISOString(),
    category: 'Healthcare',
    aiPriorityScore: 93,
  },
  {
    id: 'job-8',
    title: 'Mid-level Management',
    description,
    company: companyNamed('Ecobank Ghana'),
    location: 'Kumasi',
    type: 'Contract',
    experienceLevel: 'Mid-level',
    salaryRange: 'GH₵16k - GH₵24k',
    skills: ['Next.js', 'GraphQL', 'Figma'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 1296000000).toISOString(),
    category: 'Education',
    aiPriorityScore: 85,
  },
  {
    id: 'job-9',
    title: 'Entry Design',
    description,
    company: companyNamed('KPMG Ghana'),
    location: 'Remote',
    type: 'Internship',
    experienceLevel: 'Entry',
    salaryRange: 'GH₵18k - GH₵27k',
    skills: ['React', 'TypeScript', 'Node.js'],
    isUrgent: false,
    postedDate: new Date(Date.now() - 1468800000).toISOString(),
    category: 'Data Science',
    aiPriorityScore: 91,
  },
];

export function isLegacyDemoJobId(id: string): boolean {
  return LEGACY_DEMO_JOBS.some((job) => job.id === id);
}

export function findLegacyDemoJob(id: string): Job | undefined {
  return LEGACY_DEMO_JOBS.find((job) => job.id === id);
}
