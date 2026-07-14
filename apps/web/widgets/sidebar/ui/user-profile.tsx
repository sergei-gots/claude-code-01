import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { User } from '@/entities/user';

export function UserProfile({ user }: { user: User }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{user.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </CardContent>
    </Card>
  );
}
