export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  popular?: boolean;
}

export interface BarberProfile {
  id: string;
  name: string;
  role: string;
  bio: string;
  active: boolean;
}

export interface DaySchedule {
  dayOfWeek: number; // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
  label: string;
  shortLabel: string;
  open: string | null; // "HH:MM"
  close: string | null; // "HH:MM"
}

export const BARBERSHOP_INFO = {
  name: "Lorak Barbearia",
  shortName: "LORAK",
  tagline: "Sua referência de barbearia na Capital Cearense.",
  mission:
    "Somos especialistas em corte e barba, do clássico ao moderno (Fade). Nossa missão é oferecer um serviço premium, com ambiente exclusivo e atendimento focado na sua melhor experiência e estilo.",
  address: "Avenida Heráclito Graça, 718, Centro, Fortaleza - CE, 60140-060, Brasil",
  addressShort: "Av. Heráclito Graça, 718 — Centro, Fortaleza/CE",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Avenida+Her%C3%A1clito+Gra%C3%A7a,+718,+Centro,+Fortaleza+CE,+60140-060,+Brasil",
  timezone: "America/Fortaleza",
  utcOffset: "-03:00",
  slotIntervalMinutes: 30,
};

// Informações do desenvolvedor exibidas no rodapé
export const DEVELOPER_INFO = {
  name: "Antonio Marcos Castro",
  role: "Desenvolvedor Full Stack",
  githubUrl: "https://github.com/am-castro",
  githubHandle: "@am-castro",
  linkedinUrl: "https://www.linkedin.com/in/antoniosoft/",
  linkedinLabel: "LinkedIn",
};

export const GALLERY_CATEGORIES = [
  "Fade",
  "Barba",
  "Clássico",
  "Ambiente",
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export interface PaymentMethodConfig {
  id: string;
  name: string;
  feePercent: number; // ex: 0, 0.37, 1.99, 3.99
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethodConfig[] = [
  { id: "dinheiro", name: "Dinheiro", feePercent: 0 },
  { id: "pix", name: "Pix", feePercent: 0 },
  { id: "debito", name: "Débito", feePercent: 1.99 },
  { id: "credito", name: "Crédito", feePercent: 3.99 },
];

// Horários conforme tabela oficial da Lorak Barbearia
export const OPENING_HOURS: DaySchedule[] = [
  { dayOfWeek: 1, label: "Segunda-feira", shortLabel: "Seg", open: "10:00", close: "18:30" },
  { dayOfWeek: 2, label: "Terça-feira", shortLabel: "Ter", open: null, close: null },
  { dayOfWeek: 3, label: "Quarta-feira", shortLabel: "Qua", open: "10:00", close: "18:30" },
  { dayOfWeek: 4, label: "Quinta-feira", shortLabel: "Qui", open: "10:00", close: "18:30" },
  { dayOfWeek: 5, label: "Sexta-feira", shortLabel: "Sex", open: "10:00", close: "18:30" },
  { dayOfWeek: 6, label: "Sábado", shortLabel: "Sáb", open: "10:00", close: "16:00" },
  { dayOfWeek: 0, label: "Domingo", shortLabel: "Dom", open: null, close: null },
];

// Edite livremente os serviços, durações e valores abaixo
export const SERVICES: ServiceItem[] = [
  {
    id: "corte-fade",
    name: "Corte Clássico / Fade",
    description: "Do social clássico ao degradê navalhado com finalização premium.",
    durationMinutes: 45,
    priceCents: 4500,
    popular: true,
  },
  {
    id: "combo-corte-barba",
    name: "Combo Corte + Barba",
    description: "Experiência completa: corte personalizado + barba na navalha com toalha quente.",
    durationMinutes: 60,
    priceCents: 7000,
    popular: true,
  },
  {
    id: "barba-completa",
    name: "Barba Completa",
    description: "Modelagem, alinhamento na navalha, hidratação e pós-barba refrescante.",
    durationMinutes: 30,
    priceCents: 3500,
  },
  {
    id: "pezinho-sobrancelha",
    name: "Pezinho & Sobrancelha",
    description: "Acabamento preciso nos contornos e design de sobrancelha na navalha.",
    durationMinutes: 20,
    priceCents: 2000,
  },
  {
    id: "corte-infantil",
    name: "Corte Infantil",
    description: "Atendimento cuidadoso e estilo sob medida para os pequenos.",
    durationMinutes: 30,
    priceCents: 3500,
  },
];

// Edite a lista de profissionais abaixo.
// Se houver apenas 1 barbeiro ativo (active: true), o app seleciona automaticamente
// e exibe ao cliente que o profissional já foi selecionado.
export const BARBERS: BarberProfile[] = [
  {
    id: "karol",
    name: "Karol",
    role: "Master Barber",
    bio: "Especialista em Fade, corte clássico e acabamento na navalha.",
    active: true,
  },
];

export function getActiveBarbers(): BarberProfile[] {
  return BARBERS.filter((b) => b.active);
}

export function getServiceById(id: string): ServiceItem | undefined {
  return SERVICES.find((s) => s.id === id);
}

export function getBarberById(id: string): BarberProfile | undefined {
  return BARBERS.find((b) => b.id === id && b.active);
}

export function formatPriceBRL(priceCents: number): string {
  return (priceCents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
