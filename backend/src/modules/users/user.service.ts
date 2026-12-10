import { Prisma, Role, Status } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/app-error';
import { hashPassword } from '../../utils/password';
import { CreateUserInput, ListUsersQuery, ResetUserPasswordInput, UpdateUserInput } from './user.schema';

interface ActingUser {
  id: string;
  role: Role;
}

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  contact: true,
  status: true,
  departmentId: true,
  department: { select: { id: true, name: true, acronym: true } },
  partnerAgencyId: true,
  partnerAgency: { select: { id: true, name: true, acronym: true } },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export class UserService {
  async listUsers(query: ListUsersQuery) {
    const where: Prisma.UserWhereInput = {};

    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.partnerAgencyId) where.partnerAgencyId = query.partnerAgencyId;

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { username: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: USER_PUBLIC_SELECT,
      orderBy: { name: 'asc' },
    });

    return users;
  }

  async getUserById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: USER_PUBLIC_SELECT,
    });

    if (!user) {
      throw new NotFoundError('Usuário não encontrado');
    }

    return user;
  }

  async createUser(input: CreateUserInput, actor: ActingUser) {
    if (actor.role !== Role.ADMIN && input.role === Role.ADMIN) {
      throw new ForbiddenError('Apenas administradores podem criar usuários com perfil Administrador.');
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: input.email, mode: 'insensitive' } },
          { username: { equals: input.username, mode: 'insensitive' } },
        ],
      },
    });

    if (existing) {
      throw new ConflictError('Já existe um usuário cadastrado com este e-mail ou username');
    }

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        ...input,
        password: passwordHash,
      },
      select: USER_PUBLIC_SELECT,
    });

    return user;
  }

  async updateUser(id: string, input: UpdateUserInput, actor: ActingUser) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundError('Usuário não encontrado');
    }

    if (actor.role !== Role.ADMIN && (user.role === Role.ADMIN || input.role === Role.ADMIN)) {
      throw new ForbiddenError('Apenas administradores podem gerenciar ou atribuir o perfil Administrador.');
    }

    if (actor.id === id) {
      if (input.status === Status.INATIVO) {
        throw new BadRequestError('Você não pode desativar sua própria conta de usuário.');
      }
      if (input.role && input.role !== user.role) {
        throw new BadRequestError('Você não pode alterar seu próprio perfil de acesso.');
      }
    }

    if (input.email || input.username) {
      const conflict = await prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(input.email ? [{ email: { equals: input.email, mode: 'insensitive' as const } }] : []),
            ...(input.username ? [{ username: { equals: input.username, mode: 'insensitive' as const } }] : []),
          ],
        },
      });

      if (conflict) {
        throw new ConflictError('E-mail ou username já em uso por outro usuário');
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: input,
      select: USER_PUBLIC_SELECT,
    });

    return updated;
  }

  async resetPassword(id: string, input: ResetUserPasswordInput) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundError('Usuário não encontrado');
    }

    const passwordHash = await hashPassword(input.newPassword);

    await prisma.user.update({
      where: { id },
      data: { password: passwordHash },
    });

    return { message: 'Senha do usuário redefinida com sucesso' };
  }
}
