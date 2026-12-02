'use client';

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import Image from "next/image"
import { PlaceHolderImages } from "@/lib/placeholder-images"
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { useNeonAuth } from '@/components/neon-auth-provider';

export default function AdminLoginPage() {
    const heroImage = PlaceHolderImages.find((p) => p.id === 'hero-main');

    // Never prefill credentials here: this page is publicly reachable and any
    // known default (e.g. the old seeded admin@example.com / password pair)
    // becomes an open door (PRODUCTION_AUDIT.md F-1).
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const router = useRouter();
    const { toast } = useToast();
    const { signIn, signOut } = useNeonAuth();


    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        const { error, token } = await signIn(email, password);
        if (error) {
            toast({
                title: 'Login Failed',
                description: error.message,
                variant: 'destructive',
            });
            setIsLoading(false);
            return;
        }

        if (!token) {
            toast({
                title: 'Login Failed',
                description: 'Unable to establish a session. Please try again.',
                variant: 'destructive',
            });
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch('/api/users/me', {
                headers: { Authorization: `Bearer ${token}` },
                cache: 'no-store',
            });
            const profile = response.ok
                ? await response.json() as { isAdmin?: boolean; role?: string }
                : null;

            if (profile?.isAdmin || profile?.role === 'admin') {
                toast({
                    title: 'Admin Login Successful',
                    description: 'Redirecting to your dashboard...',
                    variant: 'vibrant',
                });
                router.push('/admin');
            } else {
                 toast({
                    title: 'Login Failed',
                    description: 'You do not have administrative privileges.',
                    variant: 'destructive',
                });
                 setIsLoading(false);
                 await signOut();
            }

        } catch (error: any) {
            console.error("Login failed:", error);
            let errorMessage = "An unknown error occurred.";
            if (error?.message) {
                errorMessage = error.message;
            }
            toast({
                title: 'Login Failed',
                description: errorMessage,
                variant: 'destructive',
            });
            setIsLoading(false);
        }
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
        <div className="absolute inset-0 bg-black/60 z-10" />
        <div className="relative z-20 w-full">
            <Card className="w-full max-w-lg mx-auto shadow-lg bg-card/95 backdrop-blur-lg border border-border">
            <CardHeader className="text-center">
                <CardTitle className="text-2xl font-black font-headline text-foreground uppercase tracking-wider">Admin Portal</CardTitle>
                <CardDescription className="text-muted-foreground font-bold font-headline mt-2 leading-relaxed">
                  Enter your credentials to access the Executive Dashboard. Access is restricted to authorized personnel only.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleLogin}>
                    <div className="grid gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                        id="email"
                        type="email"
                        placeholder="you@company.com"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <div className="flex items-center">
                        <Label htmlFor="password">Password</Label>
                        <Link href="/forgot-password" className="ml-auto inline-block text-sm text-primary hover:underline">
                            Forgot your password?
                        </Link>
                        </div>
                        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
                    </div>
                    <Button type="submit" className="w-full bg-primary font-black uppercase tracking-widest h-12" disabled={isLoading}>
                        {isLoading ? 'Logging in...' : 'Login to Console'}
                    </Button>
                    </div>
                </form>
            </CardContent>
            </Card>
        </div>
      </main>
  )
}
