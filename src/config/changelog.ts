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

export const APP_VERSION = "1.6.0";

export const CHANGELOG: ChangelogEntry[] = [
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
 * Se `lastSeenVersion` for nulo (primeiro acesso com changelog), retorna a versão mais recente.
 */
export function getUnseenChangelog(
  lastSeenVersion: string | null
): ChangelogEntry[] {
  if (!lastSeenVersion) {
    return CHANGELOG.slice(0, 1);
  }
  return CHANGELOG.filter((entry) => compareSemver(entry.version, lastSeenVersion) > 0);
}
