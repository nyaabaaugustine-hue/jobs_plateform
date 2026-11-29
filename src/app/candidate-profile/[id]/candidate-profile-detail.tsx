'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  Briefcase,
  Building,
  Calendar,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Send,
  ListChecks,
} from 'lucide-react';

export type CandidateExperience = {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
};

export type CandidateEducation = {
  id: string;
  institution: string;
  degree: string;
  period: string;
};

export type CandidateProfile = {
  id: string;
  name: string;
  professionalTitle: string;
  location: string;
  avatarUrl: string;
  bio: string;
  skills: string[];
  experience: CandidateExperience[];
  education: CandidateEducation[];
  resumeUrl: string;
};

export default function CandidateProfileDetail({ profile }: { profile: CandidateProfile }) {
  const { toast } = useToast();

  const handleAction = (title: string) => {
    toast({
      title,
      description: 'This feature is for demonstration purposes.',
      variant: 'vibrant',
    });
  };

  const initials = profile.name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .join('')
    .slice(0, 2) || 'CH';

  return (
    <main id="main-content" className="flex-1 bg-background bg-hero-glow py-16 md:py-24">
      <div className="container mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Right Sidebar */}
          <aside className="space-y-6 lg:order-last lg:sticky lg:top-24 self-start">
            <Card className="text-center">
              <CardContent className="p-6">
                <Avatar className="h-32 w-32 mx-auto mb-4 border-4 border-primary/50 shadow-lg">
                  {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt={profile.name} />}
                  <AvatarFallback className="text-4xl">{initials}</AvatarFallback>
                </Avatar>
                <h1 className="font-headline text-2xl font-bold">{profile.name}</h1>
                <p className="text-muted-foreground">{profile.professionalTitle}</p>
                {profile.location && (
                  <div className="flex justify-center items-center gap-1 text-muted-foreground text-sm mt-2">
                    <MapPin className="h-4 w-4" />
                    <span>{profile.location}</span>
                  </div>
                )}
              </CardContent>
              <CardContent className="border-t p-6">
                <div className="flex w-full gap-3">
                  <Button className="flex-1 bg-accent-gradient" onClick={() => handleAction('Invitation Sent!')}>
                    <Send className="mr-2" /> Invite
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => handleAction('Message Sent!')}>
                    <Mail className="mr-2" /> Message
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Experience</span>
                  <span className="font-semibold">
                    {profile.experience.length > 0 ? `${profile.experience.length} role${profile.experience.length === 1 ? '' : 's'}` : 'Not shared'}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Availability</span>
                  <span className="font-semibold text-emerald-700">Open to offers</span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Preferred Role</span>
                  <span className="font-semibold">Full-time</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Resume</CardTitle>
              </CardHeader>
              <CardContent>
                {profile.resumeUrl ? (
                  <Button asChild variant="outline" className="w-full">
                    <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
                      <FileText className="mr-2" /> Download CV
                    </a>
                  </Button>
                ) : (
                  <Button variant="outline" className="w-full" onClick={() => handleAction('Downloading CV...')}>
                    <FileText className="mr-2" /> Download CV
                  </Button>
                )}
              </CardContent>
            </Card>
          </aside>

          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>About Me</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {profile.bio || 'This candidate has not added a professional summary yet.'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Briefcase /> Work Experience</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {profile.experience.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No work experience shared yet.</p>
                ) : (
                  profile.experience.map((exp) => (
                    <div key={exp.id} className="flex gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary shrink-0">
                        <Building className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div className="flex-1 space-y-1">
                        <h4 className="font-semibold">{exp.title}</h4>
                        <p className="text-sm text-primary">{exp.company}</p>
                        {exp.period && (
                          <p className="text-xs text-muted-foreground flex items-center gap-2">
                            <Calendar className="h-3 w-3" />
                            {exp.period}
                          </p>
                        )}
                        {exp.description && <p className="text-sm text-muted-foreground mt-2">{exp.description}</p>}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><GraduationCap /> Education</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {profile.education.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No education history shared yet.</p>
                ) : (
                  profile.education.map((edu) => (
                    <div key={edu.id} className="flex gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary shrink-0">
                        <GraduationCap className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div className="flex-1 space-y-1">
                        <h4 className="font-semibold">{edu.institution}</h4>
                        {edu.degree && <p className="text-sm">{edu.degree}</p>}
                        {edu.period && (
                          <p className="text-xs text-muted-foreground flex items-center gap-2">
                            <Calendar className="h-3 w-3" />
                            {edu.period}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><ListChecks /> Skills</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {profile.skills.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No skills listed yet.</p>
                ) : (
                  profile.skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="text-base py-1 px-3">{skill}</Badge>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
