'use client';

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import Image from "next/image"
import { PlaceHolderImages } from "@/lib/placeholder-images"
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { PasswordInput } from '@/components/shared/password-input';
import { Loader2 } from 'lucide-react';
import { FormError } from '@/components/shared/form-error';

export default function RegisterPage() {
    const heroImage = PlaceHolderImages.find((p) => p.id === 'hero-main');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');
    
    const { toast } = useToast();
    const { signUp } = useNeonAuth();

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setFormError('Enter a valid email address.');
            return;
        }
        if (password.length < 6) {
            setFormError('Password must be at least 6 characters long.');
            return;
        }

        setIsLoading(true);

        const { error, token } = await signUp({
            email,
            password,
            name: `${firstName} ${lastName}`.trim(),
            firstName,
            lastName,
            avatar: `avatar-${Math.floor(Math.random() * 15) + 1}`,
        });

        if (error) {
            setFormError(error.message || 'Unable to create your account. Please try again.');
            toast({
                title: 'Registration Failed',
                description: error.message,
                variant: 'destructive',
            });
            setIsLoading(false);
            return;
        }

        if (token) {
            try {
                const sessionResponse = await fetch('/api/auth/session', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token }),
                });
                if (!sessionResponse.ok) {
                    setFormError('Your session could not be saved. Please try again.');
                    setIsLoading(false);
                    return;
                }
            } catch {
                setFormError('Your session could not be saved. Please try again.');
                setIsLoading(false);
                return;
            }
        }

        toast({
            title: 'Account Created!',
            description: token
                ? "You've been successfully registered. Redirecting..."
                : 'Please sign in with your new account.',
            variant: 'vibrant',
        });

        // Full navigation so the first-party session cookie is visible to
        // middleware and server layouts on the very next request.
        window.location.assign(token ? '/dashboard' : '/login');
    };

    const handleSocialSignUp = (provider: string) => {
        toast({
            title: `Sign up with ${provider}`,
            description: "Social sign-up has not been implemented in this demo.",
        });
    };

  return (
      <main id="main-content" className="flex-1 flex items-center justify-center p-4 relative">
         {heroImage && (
            <Image
              src={heroImage.imageUrl}
              alt={heroImage.description}
              fill
              className="object-cover z-0"
              data-ai-hint={heroImage.imageHint}
              priority
              sizes="100vw"
            />
          )}
        <div className="absolute inset-0 bg-black/50 z-10" />
        <div className="relative z-20 w-full">
            <Card className="w-full max-w-lg mx-auto bg-card/95 backdrop-blur-lg border border-border shadow-2xl">
            <CardHeader className="text-center">
                <CardTitle className="text-2xl font-black font-headline text-foreground uppercase tracking-wider">Create an Account</CardTitle>
                <CardDescription className="text-muted-foreground font-bold font-headline mt-2 leading-relaxed">
                  Join our community of professionals and employers. Build your profile and start applying today.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleRegister}>
                    <div className="grid gap-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                            <Label htmlFor="first-name">First name</Label>
                            <Input id="first-name" name="given-name" autoComplete="given-name" placeholder="Max" required value={firstName} onChange={e => { setFirstName(e.target.value); setFormError(''); }} />
                            </div>
                            <div className="grid gap-2">
                            <Label htmlFor="last-name">Last name</Label>
                            <Input id="last-name" name="family-name" autoComplete="family-name" placeholder="Robinson" required value={lastName} onChange={e => { setLastName(e.target.value); setFormError(''); }} />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="m@example.com"
                            required
                            value={email}
                            aria-invalid={Boolean(formError)}
                            aria-describedby={formError ? 'register-error' : undefined}
                            onChange={e => { setEmail(e.target.value); setFormError(''); }}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password">Password</Label>
                            <PasswordInput
                              id="password"
                              name="password"
                              autoComplete="new-password"
                              required
                              value={password}
                              aria-invalid={Boolean(formError)}
                              aria-describedby={formError ? 'register-error' : undefined}
                              onChange={e => { setPassword(e.target.value); setFormError(''); }}
                              showStrength
                              disabled={isLoading}
                            />
                        </div>
                        <FormError id="register-error">{formError}</FormError>
                        <Button type="submit" className="w-full bg-primary font-black uppercase tracking-widest h-12" disabled={isLoading}>
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                            {isLoading ? 'Creating Account...' : 'Create an account'}
                        </Button>
                        <div className="relative my-2">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t border-border" />
                            </div>
                            <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest">
                                <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                            </div>
                        </div>
                        <Button variant="outline" type="button" className="w-full border-border hover:bg-secondary font-bold h-12" onClick={() => handleSocialSignUp('Google')} disabled={isLoading}>
                            Sign up with Google
                        </Button>
                    </div>
                </form>
                <div className="mt-4 text-center text-sm font-medium text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login" className="font-black text-primary hover:underline uppercase tracking-wider">
                    Sign in
                </Link>
                </div>
            </CardContent>
            </Card>
        </div>
      </main>
  )
}
