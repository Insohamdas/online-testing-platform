export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary">ExamForge</h1>
          <p className="text-muted-foreground mt-1">The modern testing platform</p>
        </div>
        {children}
      </div>
    </div>
  );
}
