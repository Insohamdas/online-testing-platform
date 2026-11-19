'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Card, CardContent, CardHeader, CardTitle, CardDescription } from '@examforge/ui';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';

const schema = z.object({ email: z.string().email('Enter a valid email') });

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({ resolver: zodResolver(schema) });
  const onSubmit = async (data: { email: string }) => {
    try {
      await apiClient.post('/auth/forgot-password', data);
      setSent(true);
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  };
  if (sent) {
    return (
      <Card>
        <CardHeader><CardTitle>Check your email</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">If an account exists with that email, you will receive a password reset link shortly.</p>
          <Link href="/login" className="text-primary hover:underline text-sm mt-4 block">Back to sign in</Link>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Forgot password</CardTitle>
        <CardDescription>We&apos;ll send you a reset link</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Email</label>
            <Input type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
          <Button type="submit" className="w-full">Send reset link</Button>
        </form>
        <Link href="/login" className="text-primary hover:underline text-sm mt-4 block text-center">Back to sign in</Link>
      </CardContent>
    </Card>
  );
}
