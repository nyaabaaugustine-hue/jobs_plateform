/**
 * Deterministic demo content used to seed PostgreSQL on first run.
 * Kept free of React/icon imports so it can run from a plain Node script.
 */
import { randomUUID } from 'node:crypto';

export type SeedUser = {
  id: string;
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  avatar: string;
  role: 'jobSeeker' | 'employer' | 'recruiter' | 'hiringManager' | 'admin';
  professionalTitle: string;
  companyName?: string;
};

export type SeedCompany = {
  id: string;
  name: string;
  slug: string;
  logo: string;
  industry: string;
  location: string;
  description: string;
  website: string;
  contactEmail: string;
  whatsappNumber: string;
  employerEmail: string;
  size: string;
  subscriptionTier: 'basic' | 'pro' | 'enterprise';
  rating: number;
};

export type SeedJob = {
  id: string;
  title: string;
  slug: string;
  description: string;
  requirements: string;
  companyName: string;
  location: string;
  type: 'Full-time' | 'Part-time' | 'Contract' | 'Internship' | 'Volunteer';
  experienceLevel: 'Entry' | 'Mid-level' | 'Senior';
  salaryRange: string;
  skills: string[];
  isUrgent: boolean;
  category: string;
  aiPriorityScore: number;
  daysAgo: number;
  expiresInDays: number;
};

const COMPANY_ROWS = [
  ['mPharma', 'Healthcare', 'Accra, Ghana', 'basic', 5, '201-500'],
  ['Hubtel', 'Fintech', 'Accra, Ghana', 'pro', 8, '201-500'],
  ['MTN Ghana', 'Telecommunications', 'Accra, Ghana', 'enterprise', 3, '1000+'],
  ['GCB Bank', 'Banking', 'Accra, Ghana', 'enterprise', 12, '1000+'],
  ['Stanbic Bank', 'Banking', 'Accra, Ghana', 'pro', 6, '1000+'],
  ['GOIL', 'Oil & Gas', 'Tema, Ghana', 'basic', 9, '501-1000'],
  ['Vodafone Ghana', 'Telecommunications', 'Accra, Ghana', 'pro', 2, '1000+'],
  ['Ecobank Ghana', 'Banking', 'Accra, Ghana', 'enterprise', 7, '1000+'],
  ['KPMG Ghana', 'Consulting', 'Accra, Ghana', 'pro', 10, '501-1000'],
  ['PwC Ghana', 'Professional Services', 'Accra, Ghana', 'pro', 4, '501-1000'],
  ['Ashesi University', 'Education', 'Berekuso, Ghana', 'basic', 1, '201-500'],
  ['Nyaho Medical Centre', 'Healthcare', 'Accra, Ghana', 'basic', 15, '51-200'],
] as const;

const FIRST_NAMES = ['Ama', 'Kofi', 'Adwoa', 'Yaw', 'Esi', 'Kwame', 'Akua', 'Kwadwo', 'Abena', 'Kojo', 'Afia', 'Nana'];
const LAST_NAMES = ['Mensah', 'Addo', 'Owusu', 'Adjei', 'Serwaa', 'Boateng', 'Asare', 'Osei', 'Darko', 'Amoah', 'Frimpong', 'Ansah'];
const TITLES = [
  'Software Developer',
  'Product Manager',
  'UX/UI Designer',
  'Data Scientist',
  'Marketing Manager',
  'HR Specialist',
  'Financial Analyst',
  'Project Manager',
  'DevOps Engineer',
  'QA Engineer',
  'Content Writer',
  'Sales Executive',
  'Accountant',
  'Business Analyst',
  'Recruiter',
  'Engineering Manager',
];

export function seedUsers(): SeedUser[] {
  const users: SeedUser[] = [
    {
      id: randomUUID(),
      email: 'admin@example.com',
      name: 'Akosua Admin',
      firstName: 'Akosua',
      lastName: 'Admin',
      avatar: 'avatar-2',
      role: 'admin',
      professionalTitle: 'Platform Administrator',
    },
    {
      id: randomUUID(),
      email: 'employer@example.com',
      name: 'Kwame Employer',
      firstName: 'Kwame',
      lastName: 'Employer',
      avatar: 'avatar-4',
      role: 'employer',
      professionalTitle: 'Director of Engineering',
      companyName: 'mPharma',
    },
    {
      id: randomUUID(),
      email: 'jobseeker@example.com',
      name: 'Ama Jobseeker',
      firstName: 'Ama',
      lastName: 'Jobseeker',
      avatar: 'avatar-1',
      role: 'jobSeeker',
      professionalTitle: 'Senior React Developer',
    },
    {
      id: randomUUID(),
      email: 'recruiter@example.com',
      name: 'Esi Recruiter',
      firstName: 'Esi',
      lastName: 'Recruiter',
      avatar: 'avatar-5',
      role: 'recruiter',
      professionalTitle: 'HR Specialist',
      companyName: 'Hubtel',
    },
    {
      id: randomUUID(),
      email: 'hiring.manager@example.com',
      name: 'Yaw Manager',
      firstName: 'Yaw',
      lastName: 'Manager',
      avatar: 'avatar-6',
      role: 'hiringManager',
      professionalTitle: 'Engineering Manager',
      companyName: 'MTN Ghana',
    },
  ];

  const seekerCount = 19;
  for (let i = 0; i < seekerCount; i += 1) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 3 + 1) % LAST_NAMES.length];
    const title = TITLES[i % TITLES.length];
    users.push({
      id: randomUUID(),
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@example.com`,
      name: `${first} ${last}`,
      firstName: first,
      lastName: last,
      avatar: `avatar-${(i % 12) + 1}`,
      role: 'jobSeeker',
      professionalTitle: title,
    });
  }

  return users;
}

export function seedCompanies(users: SeedUser[]): SeedCompany[] {
  return COMPANY_ROWS.map(([name, industry, location, tier, jobCount, size], index) => {
    const employer =
      users.find((user) => user.companyName === name && user.role === 'employer') ??
      users.filter((user) => user.role === 'employer')[index % Math.max(1, users.filter((u) => u.role === 'employer').length)] ??
      users[0];
    const domain = name.toLowerCase().replace(/[^a-z0-9]/g, '');

    return {
      id: randomUUID(),
      name,
      slug: name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, ''),
      logo: `company-logo-${index + 1}`,
      industry,
      location,
      description: `${name} is a leading ${industry.toLowerCase()} organisation headquartered in ${location}. We are hiring across engineering, operations and commercial teams.`,
      website: `https://www.${domain}.com.gh`,
      contactEmail: `careers@${domain}.com`,
      whatsappNumber: `+233 24 000 ${String(1000 + index).padStart(4, '0')}`,
      employerEmail: employer.email,
      size,
      subscriptionTier: tier,
      rating: 35 + ((index * 7) % 15), // stored as tenths: 35..49 => 3.5..4.9
      jobCount,
    } as SeedCompany & { jobCount: number };
  });
}

const JOB_BLUEPRINTS: Array<{
  title: string;
  category: string;
  type: SeedJob['type'];
  level: SeedJob['experienceLevel'];
  skills: string[];
  salary: string;
  urgent?: boolean;
}> = [
  { title: 'Senior Frontend Engineer', category: 'Technology', type: 'Full-time', level: 'Senior', skills: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS'], salary: 'GH₵12k - GH₵18k', urgent: true },
  { title: 'Backend Engineer (Node.js)', category: 'Technology', type: 'Full-time', level: 'Mid-level', skills: ['Node.js', 'PostgreSQL', 'REST', 'Docker'], salary: 'GH₵9k - GH₵14k' },
  { title: 'Product Designer', category: 'Design', type: 'Full-time', level: 'Mid-level', skills: ['Figma', 'Design Systems', 'User Research'], salary: 'GH₵8k - GH₵12k' },
  { title: 'Data Analyst', category: 'Data Science', type: 'Full-time', level: 'Entry', skills: ['SQL', 'Python', 'Power BI'], salary: 'GH₵5k - GH₵8k' },
  { title: 'Marketing Manager', category: 'Marketing', type: 'Full-time', level: 'Senior', skills: ['SEO', 'Content Strategy', 'Paid Media'], salary: 'GH₵10k - GH₵15k' },
  { title: 'Financial Analyst', category: 'Finance', type: 'Full-time', level: 'Mid-level', skills: ['Financial Modelling', 'Excel', 'IFRS'], salary: 'GH₵7k - GH₵11k' },
  { title: 'DevOps Engineer', category: 'Technology', type: 'Contract', level: 'Senior', skills: ['Kubernetes', 'Terraform', 'AWS', 'CI/CD'], salary: 'GH₵14k - GH₵20k', urgent: true },
  { title: 'QA Engineer', category: 'Technology', type: 'Full-time', level: 'Mid-level', skills: ['Playwright', 'Jest', 'API Testing'], salary: 'GH₵6k - GH₵9k' },
  { title: 'HR Business Partner', category: 'Management', type: 'Full-time', level: 'Senior', skills: ['Talent Management', 'Employment Law', 'Coaching'], salary: 'GH₵9k - GH₵13k' },
  { title: 'Customer Support Specialist', category: 'Management', type: 'Part-time', level: 'Entry', skills: ['Customer Service', 'Zendesk', 'Communication'], salary: 'GH₵3k - GH₵5k' },
  { title: 'Content Writer', category: 'Marketing', type: 'Contract', level: 'Entry', skills: ['Copywriting', 'SEO', 'Editing'], salary: 'GH₵3k - GH₵6k' },
  { title: 'Mobile Engineer (React Native)', category: 'Technology', type: 'Full-time', level: 'Mid-level', skills: ['React Native', 'TypeScript', 'Expo'], salary: 'GH₵10k - GH₵15k' },
  { title: 'Cybersecurity Analyst', category: 'Technology', type: 'Full-time', level: 'Mid-level', skills: ['SIEM', 'Incident Response', 'ISO 27001'], salary: 'GH₵11k - GH₵16k' },
  { title: 'Business Development Executive', category: 'Sales', type: 'Full-time', level: 'Mid-level', skills: ['B2B Sales', 'Negotiation', 'CRM'], salary: 'GH₵7k - GH₵12k' },
  { title: 'Registered Nurse', category: 'Healthcare', type: 'Full-time', level: 'Mid-level', skills: ['Patient Care', 'Triage', 'Clinical Documentation'], salary: 'GH₵5k - GH₵8k' },
  { title: 'Lecturer, Computer Science', category: 'Education', type: 'Full-time', level: 'Senior', skills: ['Teaching', 'Research', 'Python'], salary: 'GH₵10k - GH₵16k' },
  { title: 'Graduate Trainee Programme', category: 'Management', type: 'Internship', level: 'Entry', skills: ['Analytical Thinking', 'Communication'], salary: 'GH₵2k - GH₵3k' },
  { title: 'Volunteer Community Coordinator', category: 'Management', type: 'Volunteer', level: 'Entry', skills: ['Event Planning', 'Community Outreach'], salary: 'Unpaid' },
];

const LOCATIONS = ['Accra', 'Kumasi', 'Tema', 'Takoradi', 'Remote', 'Accra', 'Remote', 'Kumasi'];

export function seedJobs(companies: SeedCompany[]): SeedJob[] {
  return JOB_BLUEPRINTS.map((blueprint, index) => {
    const company = companies[index % companies.length];
    const slugBase = `${blueprint.title}-${company.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    return {
      id: randomUUID(),
      title: blueprint.title,
      slug: `${slugBase}-${index + 1}`,
      description:
        `${company.name} is looking for a ${blueprint.title} to join our ${blueprint.category.toLowerCase()} team in ${LOCATIONS[index % LOCATIONS.length]}. ` +
        `You will work with a talented, cross-functional group to deliver measurable impact for customers across Ghana and West Africa. ` +
        `This role reports to the Head of ${blueprint.category} and offers hybrid working, a learning budget and private health cover.`,
      requirements:
        `- ${blueprint.level === 'Entry' ? '0-2' : blueprint.level === 'Mid-level' ? '3-5' : '6+'} years of relevant experience\n` +
        `- Strong command of ${blueprint.skills.slice(0, 2).join(' and ')}\n` +
        `- Excellent written and verbal communication\n` +
        `- Eligibility to work in Ghana`,
      companyName: company.name,
      location: LOCATIONS[index % LOCATIONS.length],
      type: blueprint.type,
      experienceLevel: blueprint.level,
      salaryRange: blueprint.salary,
      skills: blueprint.skills,
      isUrgent: Boolean(blueprint.urgent),
      category: blueprint.category,
      aiPriorityScore: 70 + ((index * 7) % 30),
      daysAgo: index * 2,
      expiresInDays: 21 + ((index * 3) % 30),
    };
  });
}

export const SEED_BLOG_POSTS = [
  {
    slug: 'how-to-write-a-cv-that-passes-ats',
    title: 'How to Write a CV That Passes Applicant Tracking Systems',
    excerpt:
      'Most CVs are rejected by software before a human ever reads them. Here is how to format yours so it survives the robots.',
    status: 'Published' as const,
    daysAgo: 3,
    image: 'blog-post-1',
  },
  {
    slug: 'salary-negotiation-tips-for-ghana',
    title: 'Salary Negotiation Tips for the Ghanaian Job Market',
    excerpt:
      'Benchmarks, timing and scripts for negotiating your next offer with confidence.',
    status: 'Published' as const,
    daysAgo: 10,
    image: 'blog-post-2',
  },
  {
    slug: 'remote-work-taxes-and-payroll',
    title: 'Remote Work, Taxes and Payroll: What Employers Should Know',
    excerpt:
      'A practical guide to hiring remote staff in Ghana without creating compliance headaches.',
    status: 'Published' as const,
    daysAgo: 17,
    image: 'blog-post-3',
  },
  {
    slug: 'interview-questions-for-engineering-managers',
    title: '12 Interview Questions Every Engineering Manager Should Ask',
    excerpt:
      'Structured interview questions that reveal how candidates actually think.',
    status: 'Published' as const,
    daysAgo: 24,
    image: 'blog-post-4',
  },
];

export function blogContent(title: string, excerpt: string): string {
  return `
    <p><strong>${excerpt}</strong></p>
    <h2>Why this matters</h2>
    <p>Hiring in Ghana is competitive. The difference between a good process and a great one is preparation, clarity and respect for the candidate's time.</p>
    <h2>What to do next</h2>
    <ul>
      <li>Audit your current process against the checklist below.</li>
      <li>Write down the outcome you want for every step.</li>
      <li>Measure time-to-hire and offer-acceptance rate.</li>
    </ul>
    <p>Chapel Hill gives teams the tooling to run a structured, fair and fast hiring process.</p>
  `;
}

export function seedReviews(companies: SeedCompany[], users: SeedUser[]) {
  const comments = [
    'Great place to grow your career. Management is transparent and supportive.',
    'Fast-paced environment with real ownership from day one.',
    'Good benefits and a strong learning culture.',
    'Interview process was respectful and well organised.',
    'Solid team, though processes could be more documented.',
  ];

  return companies.flatMap((company, companyIndex) =>
    users
      .filter((user) => user.role === 'jobSeeker')
      .slice(companyIndex % 5, (companyIndex % 5) + 2)
      .map((user, reviewIndex) => ({
        id: randomUUID(),
        companyId: company.id,
        userId: user.id,
        rating: 3 + ((companyIndex + reviewIndex) % 3),
        comment: comments[(companyIndex + reviewIndex) % comments.length],
      })),
  );
}
