export type ChangelogItemType = "feature" | "improvement" | "fix";

export interface ChangelogItem {
  type: ChangelogItemType;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  items: ChangelogItem[];
}

export const APP_VERSION = "1.16.0";

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "1.16.0",
    date: "22/12/2026",
    title: "Agenda em Calendário por Padrão e Preferências Salvas na Nuvem",
    items: [
      {
        type: "improvement",
        text: "Atendimentos já pagos e com horário encerrado agora ocultam os botões de ação (WhatsApp, Remarcar e Cancelar) automaticamente; basta tocar no card para exibir as opções (atendimentos futuros já pagos continuam com os botões visíveis).",
      },
      {
        type: "feature",
        text: "A Agenda agora abre por padrão no formato de Calendário e no filtro de pendentes ('A pagar'), com botão 'Restaurar padrão'.",
      },
      {
        type: "feature",
        text: "Todas as preferências do usuário (aba ativa, modo Calendário/Lista, filtros da Agenda e versão lida do changelog) agora são salvas no banco de dados por conta e sincronizam entre celular e computador.",
      },
    ],
  },
  {
    version: "1.15.2",
    date: "22/12/2026",
    title: "Manter Aba Atual ao Recarregar a Tela",
    items: [
      {
        type: "improvement",
        text: "A aba selecionada no painel agora é preservada ao recarregar a página (arrastar para baixo no celular ou F5 no computador), sem voltar automaticamente para o Painel.",
      },
    ],
  },
  {
    version: "1.15.1",
    date: "22/12/2026",
    title: "Contato WhatsApp do Desenvolvedor no Rodapé",
    items: [
      {
        type: "improvement",
        text: "Adicionado botão de contato direto via WhatsApp no rodapé da landing page com mensagem indicando origem do site da Lorak Barbearia.",
      },
    ],
  },
  {
    version: "1.15.0",
    date: "22/12/2026",
    title: "Novo Design Minimalista, Dashboard Enxuto e Layout Widescreen",
    items: [
      {
        type: "improvement",
        text: "Paleta visual refinada em todo o painel: superfícies neutras em tons escuros com um único destaque principal, eliminando excesso de cores competindo na tela.",
      },
      {
        type: "improvement",
        text: "Dashboard focado apenas nos indicadores executivos essenciais (Líquido, Previsto, Atendimentos, Resultado no Bolso, Movimento e Serviços). O destaque de Clientes Mais Frequentes foi movido para a aba Clientes.",
      },
      {
        type: "feature",
        text: "Novo layout otimizado para telas maiores (desktop/widescreen): barra lateral fixa de navegação, área de conteúdo ampliada e grades multi-coluna em Painel, Agenda, Clientes, Estoque e Financeiro.",
      },
    ],
  },
  {
    version: "1.14.0",
    date: "22/12/2026",
    title: "Desconto no Pagamento, Aniversários e Calendário Mensal",
    items: [
      {
        type: "feature",
        text: "Opção de aplicar desconto (em reais ou atalhos -R$5, -R$10, -10%) ao marcar um atendimento como pago, com cálculo automático do líquido e resumo de descontos no Dashboard.",
      },
      {
        type: "feature",
        text: "Campo opcional de data de aniversário no cadastro/edição de clientes e alerta automático de Aniversariantes do Dia no Painel e na aba Clientes.",
      },
      {
        type: "feature",
        text: "Calendário Mensal de Aniversários na aba Clientes com navegação por mês e envio de parabéns em 1 clique no WhatsApp usando modelo editável em Config → Ajustes.",
      },
    ],
  },
  {
    version: "1.13.1",
    date: "22/12/2026",
    title: "Sobreposição em Cascata (Estilo Google Agenda) no Calendário",
    items: [
      {
        type: "improvement",
        text: "Na visão de Calendário da Agenda, atendimentos iniciados depois enquanto outro ainda está em andamento agora entram em cascata à direita com recorte destacado (estilo Google Agenda), mantendo o atendimento anterior em largura total e ambos 100% legíveis.",
      },
    ],
  },
  {
    version: "1.13.0",
    date: "22/12/2026",
    title: "Total de Gorjetas no Período no Dashboard",
    items: [
      {
        type: "feature",
        text: "O card Líquido (Pago) do Painel agora exibe separadamente o total de Gorjetas recebidas no período selecionado (e a quantidade de atendimentos com gorjeta).",
      },
    ],
  },
  {
    version: "1.12.1",
    date: "22/12/2026",
    title: "Agendamentos Sobrepostos Lado a Lado no Calendário",
    items: [
      {
        type: "improvement",
        text: "Na visão de Calendário da Agenda, atendimentos com horários sobrepostos agora são distribuídos automaticamente lado a lado em colunas (estilo Google Agenda), evitando que um cartão cubra o outro.",
      },
    ],
  },
  {
    version: "1.12.0",
    date: "22/12/2026",
    title: "Visão de Calendário (Grade Diária Interativa) na Agenda",
    items: [
      {
        type: "feature",
        text: "Novo botão 'Ver Calendário' na Agenda com grade vertical de horários do dia, linha vermelha em tempo real do horário atual, filtro rápido por barbeiro e blocos proporcionais à duração de cada atendimento.",
      },
      {
        type: "feature",
        text: "Toque em qualquer horário vago (+ Agendar às HH:MM) para abrir o cadastro já preenchido com data, horário e barbeiro; toque no valor ($ R$) para confirmar pagamento/gorjeta ou no bloco para editar.",
      },
    ],
  },
  {
    version: "1.11.0",
    date: "22/12/2026",
    title: "Gorjeta Opcional ao Confirmar Pagamento",
    items: [
      {
        type: "feature",
        text: "Novo campo opcional de Gorjeta (com atalhos +R$5, +R$10, +R$20) ao marcar um atendimento como pago na Agenda, somando automaticamente ao faturamento bruto e ao lucro líquido no Painel e nos relatórios por barbeiro.",
      },
    ],
  },
  {
    version: "1.10.0",
    date: "22/12/2026",
    title: "Botão Unificado 'Novo' na Agenda e Encaixes em Dias Sem Horário Fixo",
    items: [
      {
        type: "improvement",
        text: "Unificados os botões de cadastro da Agenda em um único botão 'Novo', com abas no topo do modal para alternar entre 'Com Agendamento' e 'Sem Agendamento'.",
      },
      {
        type: "feature",
        text: "Agora é possível cadastrar agendamentos e serviços extras com horário manual mesmo em dias fechados ou sem horário fixo na barbearia.",
      },
    ],
  },
  {
    version: "1.9.0",
    date: "21/12/2026",
    title: "Paginação, Filtros Avançados na Agenda e Confirmação no WhatsApp",
    items: [
      {
        type: "feature",
        text: "Paginação nas telas de Agenda e Clientes (25 itens por página por padrão, com seletor para 10, 20, 25, 30, 50 ou 100 por página).",
      },
      {
        type: "feature",
        text: "Novos filtros avançados na Agenda: busca por nome/telefone, forma de pagamento, status de pagamento (Pago / A pagar), origem (Agendado / Sem Agendamento) e barbeiro.",
      },
      {
        type: "feature",
        text: "Seleção visual de múltiplos horários disponíveis ao cadastrar um atendimento na Agenda (substituindo o campo Término) e bloqueio automático no site.",
      },
      {
        type: "feature",
        text: "Botão 'Confirmar no WhatsApp' nos agendamentos e banner rápido logo após cadastrar um horário para abrir o WhatsApp com a mensagem pronta.",
      },
    ],
  },
  {
    version: "1.8.0",
    date: "21/12/2026",
    title: "Nova Navegação, Financeiro, Corte sem Agendamento e Horário Especial",
    items: [
      {
        type: "feature",
        text: "Nova aba Financeiro dedicada para lançar, editar e excluir gastos e mantimentos, com suporte a Gastos Recorrentes (mensais e anuais) e lembrete automático ao abrir o Painel.",
      },
      {
        type: "feature",
        text: "Cadastro de Corte sem Agendamento (Avulso) na Agenda sem bloquear horários online, com novo comparativo de Lucro via Agendamento vs Sem Agendamento no Painel.",
      },
      {
        type: "feature",
        text: "Horário Especial em Data Específica (ex: meio período em uma quarta-feira) refletindo para clientes e para a agenda.",
      },
      {
        type: "feature",
        text: "Fotos de produtos salvas em base64 (tirar foto pela câmera na hora ou importar da galeria) exibidas na Loja da Selva.",
      },
      {
        type: "improvement",
        text: "Na tela do cliente (/agendar), agora é possível selecionar múltiplos serviços com botão Próximo (sem scroll automático forçado), e no admin aparecem apenas horários disponíveis para evitar conflitos.",
      },
      {
        type: "improvement",
        text: "Menu inferior mais limpo com 6 abas (Catálogo e Fotos dentro de Config, Backups por último, alerta de backup do dia no Painel, faixa verde compacta quando todos os clientes estão ativos e retenção automática de 7 dias para backups).",
      },
    ],
  },
  {
    version: "1.7.0",
    date: "21/12/2026",
    title: "Venda de Produtos, Estoque, Gastos e Carrinho no Site",
    items: [
      {
        type: "feature",
        text: "Nova aba Produtos no painel administrativo para gerenciar estoque (preço de custo, venda e lucro automático), registrar vendas e controlar gastos/mantimentos mensais.",
      },
      {
        type: "feature",
        text: "Controle de Ativo/Inativo por produto para escolher exatamente o que fica visível para venda no site.",
      },
      {
        type: "feature",
        text: "Nova seção de Produtos na landing page com carrinho de compras que envia os itens, quantidades e total direto para o WhatsApp da barbearia.",
      },
      {
        type: "feature",
        text: "Novos cards no Painel com Lucro de Produtos, Gastos/Mantimentos, Resultado Final no Bolso (Serviços + Produtos − Gastos) e alerta de estoque baixo.",
      },
    ],
  },
  {
    version: "1.6.0",
    date: "20/12/2026",
    title: "Relatório por Barbeiro, Edição de Serviços e Changelog",
    items: [
      {
        type: "feature",
        text: "Novo Relatório por Barbeiro no Painel: lucro bruto, líquido, taxas, ticket médio, tempo em cadeira, clientes exclusivos (que cortam só com ele) e resumo copiável para WhatsApp.",
      },
      {
        type: "feature",
        text: "Agora é possível alterar o(s) serviço(s) de um agendamento mesmo depois de confirmado ou pago — com recálculo automático do valor bruto, taxa e lucro líquido.",
      },
      {
        type: "feature",
        text: "Histórico de atualizações (Changelog) automático ao entrar em novas versões e acessível a qualquer momento em Config.",
      },
      {
        type: "fix",
        text: "Login com conta Google estabilizado via proxy same-origin, eliminando bloqueios de popup e falhas no Chrome/Safari.",
      },
    ],
  },
  {
    version: "1.5.0",
    date: "19/12/2026",
    title: "Multi-serviços, Horários Livres e Formas de Pagamento",
    items: [
      {
        type: "feature",
        text: "Seleção de múltiplos serviços no mesmo atendimento somando valores automaticamente e duração personalizada.",
      },
      {
        type: "feature",
        text: "Visualizador de Horários Livres do dia com botão Copiar e Enviar no WhatsApp.",
      },
      {
        type: "feature",
        text: "Cadastro de formas de pagamento com taxas decimais (ex: 0,37%) e opção de editar o pagamento depois de marcado como pago.",
      },
      {
        type: "improvement",
        text: "Ranking de clientes fiéis contabilizando apenas atendimentos efetivamente pagos.",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "18/12/2026",
    title: "Clientes Inativos, Macros, Backup e Gráfico Semanal",
    items: [
      {
        type: "feature",
        text: "Aba dedicada de Clientes com aviso visual para clientes que não voltam há X meses e mensagens automáticas com macros ({client.name}).",
      },
      {
        type: "feature",
        text: "Backup completo (JSON local, Google Drive e snapshot automático diário) incluindo configurações, clientes e agenda.",
      },
      {
        type: "improvement",
        text: "Gráfico semanal clicável exibindo dia da semana e data (ex: sex - 18/12/26) e botão opcional para unir horários seguidos do mesmo cliente.",
      },
    ],
  },
];

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number(n) || 0);
  const pb = b.split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Retorna todas as versões estritamente mais novas que `lastSeenVersion`.
 * Se `lastSeenVersion` for nulo (usuário ainda não clicou em "Entendi"), retorna todas as versões disponíveis.
 */
export function getUnseenChangelog(
  lastSeenVersion: string | null
): ChangelogEntry[] {
  if (!lastSeenVersion) {
    return CHANGELOG;
  }
  return CHANGELOG.filter((entry) => compareSemver(entry.version, lastSeenVersion) > 0);
}
