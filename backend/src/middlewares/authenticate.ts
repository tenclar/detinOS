import { Status } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { UnauthorizedError } from '../utils/app-error';

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    throw new UnauthorizedError('Token de autenticação ausente ou inválido');
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: request.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      role: true,
      status: true,
      departmentId: true,
      partnerAgencyId: true,
    },
  });

  if (!dbUser || dbUser.status !== Status.ATIVO) {
    throw new UnauthorizedError('Conta de usuário inativa ou não encontrada. Faça login novamente.');
  }

  request.user = {
    id: dbUser.id,
    email: dbUser.email,
    username: dbUser.username,
    name: dbUser.name,
    role: dbUser.role,
    departmentId: dbUser.departmentId,
    partnerAgencyId: dbUser.partnerAgencyId,
  };
}
