'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, Award, Calendar, Building2, User, Trophy, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';

interface CertificateVerification {
  valid: boolean;
  certificateNo?: string;
  issuedAt?: string;
  candidate?: string;
  testTitle?: string;
  organization?: string;
  score?: number;
  completedAt?: string;
  message?: string;
}

export default function VerifyCertificatePage() {
  const params = useParams();
  const attemptId = params.attemptId as string;

  const { data, isLoading, error } = useQuery<CertificateVerification>({
    queryKey: ['certificate', 'verify', attemptId],
    queryFn: async () => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/v1/verify/${attemptId}`);
      if (!res.ok) throw new Error('Failed to verify certificate');
      return res.json();
    },
    enabled: !!attemptId,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Verification Failed</h2>
            <p className="text-gray-600">Unable to verify this certificate. Please try again later.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data?.valid) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Invalid Certificate</h2>
            <p className="text-gray-600">{data?.message || 'No certificate found for this attempt.'}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full shadow-xl">
        <CardHeader className="text-center border-b bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-t-lg">
          <div className="flex justify-center mb-2">
            <CheckCircle className="h-12 w-12" />
          </div>
          <CardTitle className="text-2xl">Certificate Verified</CardTitle>
          <p className="text-indigo-100 text-sm mt-1">This is an authentic certificate issued by ExamForge</p>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Certificate Number */}
          <div className="text-center pb-4 border-b">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Certificate Number</p>
            <p className="text-lg font-mono font-semibold text-indigo-600">{data.certificateNo}</p>
          </div>

          {/* Details Grid */}
          <div className="grid gap-4">
            <DetailRow icon={User} label="Awarded To" value={data.candidate || 'Unknown'} />
            <DetailRow icon={Award} label="For Completing" value={data.testTitle || 'Unknown Test'} />
            <DetailRow icon={Building2} label="Issued By" value={data.organization || 'Unknown Organization'} />
            <DetailRow icon={Trophy} label="Score Achieved" value={`${data.score?.toFixed(1) ?? 0}%`} highlight />
            <DetailRow
              icon={Calendar}
              label="Certificate Issued"
              value={data.issuedAt ? new Date(data.issuedAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              }) : 'Unknown'}
            />
          </div>

          {/* Footer */}
          <div className="pt-4 border-t text-center">
            <p className="text-xs text-gray-400">
              Verified on {new Date().toLocaleString()}
            </p>
            <a
              href="/"
              className="text-indigo-600 hover:text-indigo-700 text-sm font-medium mt-2 inline-block"
            >
              Learn more about ExamForge →
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
  highlight = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-lg ${highlight ? 'bg-green-100' : 'bg-gray-100'}`}>
        <Icon className={`h-5 w-5 ${highlight ? 'text-green-600' : 'text-gray-600'}`} />
      </div>
      <div className="flex-1">
        <p className="text-xs text-gray-500">{label}</p>
        <p className={`font-medium ${highlight ? 'text-green-700' : 'text-gray-900'}`}>{value}</p>
      </div>
    </div>
  );
}
