import { BARBERSHOP_INFO } from "@/config/barbershop";

export interface MessageTemplatesConfig {
  inactiveClient: string;
  loyalClient: string;
  appointmentConfirm: string;
  birthdayClient: string;
}

export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplatesConfig = {
  inactiveClient:
    "Olá {client.name}! Tudo bem? Aqui é da {barbershop.name} 💈 Faz {client.days_away} dias desde seu último corte ({client.last_visit}) e passamos para saber se está tudo bem com você. Quando quiser dar aquele trato no visual, estamos por aqui! {booking.url}",
  loyalClient:
    "Olá {client.name}! 🏆 Aqui é da {barbershop.name}! Você completou {client.cuts} atendimentos conosco e queremos te agradecer com um presente especial no seu próximo corte! 💈",
  appointmentConfirm:
    "Olá {client.name}! Seu horário de {appointment.service} na {barbershop.name} está confirmado para {appointment.date} às {appointment.time} com {appointment.barber}. Te aguardamos! 💈",
  birthdayClient:
    "Parabéns, {client.name}! 🎉🎂 A equipe da {barbershop.name} deseja um feliz aniversário cheio de saúde, conquistas e estilo! Venha comemorar dando aquele tapa no visual com a gente. 💈 {booking.url}",
};

export interface MacroDefinition {
  token: string;
  label: string;
}

export const AVAILABLE_MACROS: MacroDefinition[] = [
  { token: "{client.name}", label: "Nome do cliente" },
  { token: "{client.phone}", label: "Telefone" },
  { token: "{client.cuts}", label: "Qtd. cortes" },
  { token: "{client.days_away}", label: "Dias sem ir" },
  { token: "{client.last_visit}", label: "Última visita" },
  { token: "{appointment.service}", label: "Serviço" },
  { token: "{appointment.date}", label: "Data" },
  { token: "{appointment.time}", label: "Horário" },
  { token: "{appointment.barber}", label: "Profissional" },
  { token: "{barbershop.name}", label: "Nome barbearia" },
  { token: "{booking.url}", label: "Link agendar" },
];

export interface TemplateVariables {
  clientName?: string;
  clientPhone?: string;
  clientCuts?: number;
  clientDaysAway?: number | null;
  clientLastVisit?: string | null;
  appointmentService?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  appointmentBarber?: string;
}

export function renderMessageTemplate(
  template: string,
  vars: TemplateVariables
): string {
  const replacements: Record<string, string> = {
    "{client.name}": vars.clientName || "Cliente",
    "{client.phone}": vars.clientPhone || "",
    "{client.cuts}": String(vars.clientCuts ?? 0),
    "{client.days_away}":
      vars.clientDaysAway !== null && vars.clientDaysAway !== undefined
        ? String(vars.clientDaysAway)
        : "alguns",
    "{client.last_visit}": vars.clientLastVisit || "última visita",
    "{appointment.service}": vars.appointmentService || "atendimento",
    "{appointment.date}": vars.appointmentDate || "",
    "{appointment.time}": vars.appointmentTime || "",
    "{appointment.barber}": vars.appointmentBarber || BARBERSHOP_INFO.name,
    "{barbershop.name}": BARBERSHOP_INFO.name,
    "{booking.url}": "https://lorak-barbearia.vercel.app/agendar",
  };

  let output = template;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}
