import fs from 'node:fs';
import path from 'node:path';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

function renderLine(line: string, index: number) {
  if (line.startsWith('## ')) {
    return (
      <h2 key={index} className="mt-4 text-lg font-semibold">
        {line.slice(3)}
      </h2>
    );
  }
  if (line.startsWith('# ')) {
    return null;
  }
  if (line.trim().length === 0) {
    return null;
  }
  return (
    <p key={index} className="mt-2 text-sm text-muted-foreground">
      {line}
    </p>
  );
}

export default function UserAgreementPage() {
  const filePath = path.join(process.cwd(), 'resources', 'user-agreement.md');
  const content = fs.readFileSync(filePath, 'utf-8');
  const title = content.match(/^# (.+)$/m)?.[1] ?? 'User Agreement';

  return (
    <main className="flex min-h-screen items-start justify-center px-6 py-12">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>{content.split('\n').map(renderLine)}</CardContent>
      </Card>
    </main>
  );
}
