import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { timestamp: 'desc' },
      take: 100,
    });

    return Response.json({ notifications });
  } catch (error) {
    console.error('Failed to load notifications:', error);
    return Response.json({ error: 'Failed to load notifications' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = String(body?.message || '').trim();

    if (!message) {
      return Response.json({ error: 'Message is required' }, { status: 400 });
    }

    const notification = await prisma.notification.create({
      data: {
        message,
        read: Boolean(body?.read ?? false),
        timestamp: body?.timestamp ? new Date(body.timestamp) : new Date(),
      },
    });

    return Response.json({ notification });
  } catch (error) {
    console.error('Failed to create notification:', error);
    return Response.json({ error: 'Failed to create notification' }, { status: 500 });
  }
}
