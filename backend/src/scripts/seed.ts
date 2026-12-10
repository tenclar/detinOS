import path from 'path';
import dotenv from 'dotenv';
import {
  ArticleAudience,
  ArticleStatus,
  CommentType,
  PrismaClient,
  Priority,
  Role,
  SphereType,
  Status,
  TicketStatus,
  Urgency,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

// Garante carregamento do .env em execuções locais
dotenv.config();
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
}

const prisma = new PrismaClient();

export async function runSeed() {
  try {
    if (process.env.RUN_SEED === 'false') {
      console.log('⏭️  Seed ignorado (RUN_SEED=false).');
      return;
    }

    const isProd = process.env.NODE_ENV === 'production';
  const includeDemoData =
    process.env.SEED_DEMO === 'true' ||
    (!isProd && process.env.SEED_DEMO !== 'false');

  console.log(
    `🌱 Iniciando bootstrap/seed do banco detinOS (NODE_ENV=${process.env.NODE_ENV || 'development'}, SEED_DEMO=${includeDemoData})...`
  );

  // 1. Setores Internos iniciais (popula apenas se a tabela estiver vazia, ou garante em modo demo)
  const departmentsCount = await prisma.department.count();
  if (departmentsCount === 0 || includeDemoData) {
    console.log('🏢 Garantindo setores internos iniciais...');
    const defaultDepartments = [
      { name: 'Recursos Humanos', acronym: 'RH', head: 'Marta Dias', phoneExtension: '2001' },
      { name: 'Atendimento ao Público', acronym: 'ATEND', head: 'Carlos Silva', phoneExtension: '2005' },
      { name: 'Tecnologia da Informação', acronym: 'DTI', head: 'Ricardo Santos', phoneExtension: '2099' },
      { name: 'Gabinete / Direção', acronym: 'GAB', head: 'Ana Souza', phoneExtension: '2010' },
    ];

    for (const dept of defaultDepartments) {
      await prisma.department.upsert({
        where: { name: dept.name },
        update: {},
        create: {
          ...dept,
          status: Status.ATIVO,
        },
      });
    }
  }

  // 2. Órgãos Parceiros iniciais (popula apenas se a tabela estiver vazia, ou garante em modo demo)
  const agenciesCount = await prisma.partnerAgency.count();
  if (agenciesCount === 0 || includeDemoData) {
    console.log('🏛️ Garantindo órgãos parceiros iniciais...');
    const defaultAgencies = [
      {
        name: 'Departamento Estadual de Trânsito',
        acronym: 'Detran',
        sphere: SphereType.ESTADUAL,
        contact: '(68) 3211-1234',
      },
      {
        name: 'Secretaria da Fazenda',
        acronym: 'Sefaz',
        sphere: SphereType.ESTADUAL,
        contact: '(68) 3211-9999',
      },
      {
        name: 'Secretaria Estadual de Saúde',
        acronym: 'Sesacre',
        sphere: SphereType.ESTADUAL,
        contact: '(68) 3215-5000',
      },
    ];

    for (const agency of defaultAgencies) {
      await prisma.partnerAgency.upsert({
        where: { name: agency.name },
        update: {},
        create: {
          ...agency,
          status: Status.ATIVO,
        },
      });
    }
  }

  // 3. Categorias & Regras de SLA iniciais (popula apenas se a tabela estiver vazia, ou garante em modo demo)
  const categoriesCount = await prisma.category.count();
  if (categoriesCount === 0 || includeDemoData) {
    console.log('🏷️ Garantindo categorias de atendimento e SLAs iniciais...');
    const defaultCategories = [
      {
        name: 'Internet / Rede',
        description: 'Problemas de conexão, lentidão na rede ou cabeamento',
        responsibleTeam: 'Infraestrutura e Redes',
        slaFirstResponseMin: 15,
        slaResolutionMin: 120,
      },
      {
        name: 'Computador / Equipamento',
        description: 'Falhas de hardware, lentidão no PC ou periféricos',
        responsibleTeam: 'Suporte N1 / Manutenção',
        slaFirstResponseMin: 30,
        slaResolutionMin: 240,
      },
      {
        name: 'Impressora',
        description: 'Atolamento de papel, falta de toner ou erro de driver',
        responsibleTeam: 'Suporte N1',
        slaFirstResponseMin: 30,
        slaResolutionMin: 180,
      },
      {
        name: 'Sistemas Internos',
        description: 'Instabilidade em sistemas como SEI, RH, Folha ou ERP',
        responsibleTeam: 'Desenvolvimento e Sistemas',
        slaFirstResponseMin: 60,
        slaResolutionMin: 480,
      },
      {
        name: 'Solicitação de Acesso / Senha',
        description: 'Reset de senha de rede, criação de usuários ou permissões',
        responsibleTeam: 'Segurança e Acessos',
        slaFirstResponseMin: 20,
        slaResolutionMin: 60,
      },
    ];

    for (const category of defaultCategories) {
      await prisma.category.upsert({
        where: { name: category.name },
        update: {},
        create: {
          ...category,
          status: Status.ATIVO,
        },
      });
    }
  }

  // 4. Garantir ao menos um usuário ADMIN inicial (nunca sobrescreve senha/dados de admin já existente)
  const dti = await prisma.department.findUnique({ where: { name: 'Tecnologia da Informação' } });
  const existingAdminCount = await prisma.user.count({ where: { role: Role.ADMIN } });

  let adminUser = await prisma.user.findFirst({ where: { role: Role.ADMIN } });
  if (existingAdminCount === 0) {
    console.log('🔐 Nenhum administrador encontrado — criando conta ADMIN inicial...');
    const initialAdminPassword =
      process.env.INITIAL_ADMIN_PASSWORD?.trim() ||
      process.env.ADMIN_INITIAL_PASSWORD?.trim() ||
      'admin123';
    const adminPasswordHash = await bcrypt.hash(initialAdminPassword, 10);

    adminUser = await prisma.user.upsert({
      where: { email: 'admin@detinos.local' },
      update: {},
      create: {
        username: 'admin',
        email: 'admin@detinos.local',
        name: 'Administrador do Sistema',
        password: adminPasswordHash,
        role: Role.ADMIN,
        contact: '(68) 99999-1000',
        departmentId: dti?.id ?? null,
        status: Status.ATIVO,
      },
    });
  } else {
    console.log('✅ Conta ADMIN já existente — mantida sem alterações.');
  }

  if (!includeDemoData) {
    console.log('✅ Bootstrap de produção finalizado com sucesso!');
    return;
  }

  // 5. Dados de Demonstração (apenas em desenvolvimento ou com SEED_DEMO=true)
  console.log('🧪 Populando usuários, chamados e artigos de demonstração...');
  const defaultPasswordHash = await bcrypt.hash('senha123', 10);

  const rh = await prisma.department.findUnique({ where: { name: 'Recursos Humanos' } });
  const atendimento = await prisma.department.findUnique({ where: { name: 'Atendimento ao Público' } });
  const gabinete = await prisma.department.findUnique({ where: { name: 'Gabinete / Direção' } });
  const detran = await prisma.partnerAgency.findUnique({ where: { name: 'Departamento Estadual de Trânsito' } });

  const catRede = await prisma.category.findUnique({ where: { name: 'Internet / Rede' } });
  const catImpressora = await prisma.category.findUnique({ where: { name: 'Impressora' } });
  const catSistemas = await prisma.category.findUnique({ where: { name: 'Sistemas Internos' } });
  const catAcessos = await prisma.category.findUnique({ where: { name: 'Solicitação de Acesso / Senha' } });

  await prisma.user.upsert({
    where: { email: 'coordenador@detinos.local' },
    update: {},
    create: {
      username: 'coordenador',
      email: 'coordenador@detinos.local',
      name: 'Ricardo Santos (Coordenador DTI)',
      password: defaultPasswordHash,
      role: Role.GESTOR,
      contact: '(68) 99999-2000',
      departmentId: dti?.id ?? null,
      status: Status.ATIVO,
    },
  });

  const tecnico = await prisma.user.upsert({
    where: { email: 'roberto.ti@detinos.local' },
    update: {},
    create: {
      username: 'roberto.ti',
      email: 'roberto.ti@detinos.local',
      name: 'Roberto TI',
      password: defaultPasswordHash,
      role: Role.TECNICO,
      contact: '(68) 99999-3000',
      departmentId: dti?.id ?? null,
      status: Status.ATIVO,
    },
  });

  const usuario = await prisma.user.upsert({
    where: { email: 'joao.silva@detinos.local' },
    update: {},
    create: {
      username: 'joao.silva',
      email: 'joao.silva@detinos.local',
      name: 'João Silva',
      password: defaultPasswordHash,
      role: Role.USUARIO_COMUM,
      contact: '(68) 99999-4000',
      departmentId: rh?.id ?? null,
      status: Status.ATIVO,
    },
  });

  const usuarioParceiro = await prisma.user.upsert({
    where: { email: 'maria.silva@detran.local' },
    update: {},
    create: {
      username: 'maria.silva',
      email: 'maria.silva@detran.local',
      name: 'Maria Silva (Detran)',
      password: defaultPasswordHash,
      role: Role.USUARIO_COMUM,
      contact: '(68) 99999-5000',
      partnerAgencyId: detran?.id ?? null,
      status: Status.ATIVO,
    },
  });

  if (catSistemas) {
    const ticket1 = await prisma.ticket.upsert({
      where: { protocol: '2026-0001' },
      update: {},
      create: {
        protocol: '2026-0001',
        title: 'Sistema SEI fora do ar',
        description:
          'O sistema SEI parou de funcionar de repente. Ao tentar logar, recebo a mensagem "Erro 502 Bad Gateway".',
        status: TicketStatus.EM_ANDAMENTO,
        priority: Priority.CRITICA,
        urgency: Urgency.CRITICA,
        location: 'Bloco A, 1º Andar, Mesa 05',
        contact: '(68) 99999-5000',
        authorId: usuarioParceiro.id,
        assigneeId: tecnico.id,
        departmentId: gabinete?.id ?? null,
        partnerAgencyId: detran?.id ?? null,
        categoryId: catSistemas.id,
        slaFirstResponseAt: new Date(Date.now() + 15 * 60 * 1000),
        slaResolutionAt: new Date(Date.now() + 45 * 60 * 1000),
        firstRespondedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    });

    // Idempotente: só cria comentários demo se o chamado ainda não tiver nenhum comentário
    const existingComments = await prisma.comment.count({ where: { ticketId: ticket1.id } });
    if (existingComments === 0) {
      await prisma.comment.createMany({
        data: [
          {
            ticketId: ticket1.id,
            authorId: usuarioParceiro.id,
            type: CommentType.USER,
            content:
              'O sistema SEI parou de funcionar de repente. Ao tentar logar, recebo a mensagem "Erro 502 Bad Gateway". Precisamos de acesso urgente para despachar processos importantes que vencem hoje.',
            isInternal: false,
          },
          {
            ticketId: ticket1.id,
            authorId: null,
            type: CommentType.SYSTEM,
            content: 'Chamado criado e classificado com prioridade Crítica.',
            isInternal: false,
          },
          {
            ticketId: ticket1.id,
            authorId: tecnico.id,
            type: CommentType.TECH,
            content:
              'Bom dia Maria, estamos verificando o problema junto à equipe de infraestrutura. Retornamos em breve.',
            isInternal: false,
          },
        ],
      });
    }
  }

  if (catRede) {
    await prisma.ticket.upsert({
      where: { protocol: '2026-0002' },
      update: {},
      create: {
        protocol: '2026-0002',
        title: 'Rede caindo constantemente nos guichês',
        description: 'Oscilação constante na conexão de rede dos guichês 10 a 14.',
        status: TicketStatus.NOVO,
        priority: Priority.ALTA,
        urgency: Urgency.ALTA,
        location: 'Térreo, Guichês 10 a 14',
        contact: '(68) 99999-4000',
        authorId: usuario.id,
        departmentId: atendimento?.id ?? null,
        categoryId: catRede.id,
        slaFirstResponseAt: new Date(Date.now() + 30 * 60 * 1000),
        slaResolutionAt: new Date(Date.now() + 120 * 60 * 1000),
      },
    });
  }

  if (catAcessos && adminUser) {
    await prisma.article.upsert({
      where: { slug: 'como-redefinir-sua-senha-da-rede' },
      update: {},
      create: {
        title: 'Como redefinir sua senha da rede',
        slug: 'como-redefinir-sua-senha-da-rede',
        excerpt: 'Passo a passo rápido para resetar a senha do Windows sem precisar abrir chamado.',
        content:
          'Para resetar a senha do Windows no seu computador: 1. Pressione CTRL + ALT + DEL; 2. Selecione a opção Alterar Senha; 3. Insira sua senha antiga e digite a nova com no mínimo 8 caracteres.',
        categoryId: catAcessos.id,
        authorId: adminUser.id,
        audience: ArticleAudience.GERAL,
        status: ArticleStatus.PUBLICADO,
        views: 1245,
        usefulVotes: 98,
        notUsefulVotes: 2,
      },
    });
  }

  if (catSistemas) {
    await prisma.article.upsert({
      where: { slug: 'solucao-para-o-erro-502-no-sistema-sei' },
      update: {},
      create: {
        title: 'Solução para o Erro 502 no Sistema SEI',
        slug: 'solucao-para-o-erro-502-no-sistema-sei',
        excerpt: 'Se você encontrar o Erro 502 Bad Gateway ao acessar o SEI, limpe o cache do seu navegador.',
        content:
          'Ao encontrar o erro 502 no SEI: 1. Pressione CTRL + F5 para recarregar limpando o cache; 2. Teste o acesso em uma janela anônima; 3. Caso o problema persista, verifique a conexão com o servidor proxy.',
        categoryId: catSistemas.id,
        authorId: tecnico.id,
        audience: ArticleAudience.GERAL,
        status: ArticleStatus.PUBLICADO,
        views: 890,
        usefulVotes: 85,
        notUsefulVotes: 5,
      },
    });
  }

  if (catImpressora) {
    await prisma.article.upsert({
      where: { slug: 'como-adicionar-impressora-padrao-setor' },
      update: {},
      create: {
        title: 'Como adicionar a Impressora Padrão no seu setor',
        slug: 'como-adicionar-impressora-padrao-setor',
        excerpt: 'Aprenda a mapear as impressoras de rede da OCA através do menu Dispositivos e Impressoras.',
        content:
          'Para mapear a impressora do seu setor: 1. Abra o Executar (Win + R); 2. Digite \\\\printserver.oca; 3. Dê duplo clique na impressora do seu setor (ex: IMP_RH_01).',
        categoryId: catImpressora.id,
        authorId: tecnico.id,
        audience: ArticleAudience.GERAL,
        status: ArticleStatus.PUBLICADO,
        views: 532,
        usefulVotes: 92,
        notUsefulVotes: 1,
      },
    });
  }

  console.log('✅ Seed completo finalizado com sucesso!');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((e) => {
    console.error('❌ Erro durante a execução do seed:', e);
    process.exit(1);
  });
}
