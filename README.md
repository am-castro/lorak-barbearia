# Lorak Barbearia — Agendamento Online

Aplicação web serverless de agendamento por número de telefone (sem login) para a **Lorak Barbearia** (Fortaleza - CE), construída com **Next.js (App Router)**, **Tailwind CSS** e **Firebase Firestore**, pronta para deploy no **Vercel**.

## Funcionalidades

- **Agendamento sem login**: apenas número de telefone (WhatsApp com DDD) e nome.
- **Consulta de agendamentos por telefone**: aba *Meus Agendamentos* para visualizar próximos horários, histórico e cancelar reservas.
- **Integração com a agenda do cliente**: botões diretos para **Google Agenda** e download de arquivo **`.ics`** (Apple Calendar, Outlook, Android) com lembrete de 30 minutos e endereço da barbearia.
- **Seleção inteligente de barbeiros**: suporta vários barbeiros (com opção "Qualquer disponível") e, quando houver apenas 1 profissional ativo, seleciona automaticamente indicando ao cliente que já foi selecionado.
- **Horários oficiais de funcionamento** (fuso `America/Fortaleza`):
  - Segunda, Quarta, Quinta e Sexta: `10:00 - 18:30`
  - Sábado: `10:00 - 16:00`
  - Terça e Domingo: `Fechada`

## Personalização (Serviços, Preços e Barbeiros)

Edite o arquivo [`src/config/barbershop.ts`](src/config/barbershop.ts) para alterar serviços, durações, preços, horários de funcionamento ou lista de barbeiros.

## Variáveis de Ambiente (Firebase)

Copie `.env.example` para `.env.local` e preencha com as credenciais do seu app Web no Firebase:

```env
FIREBASE_API_KEY=
FIREBASE_AUTH_DOMAIN=
FIREBASE_PROJECT_ID=
FIREBASE_STORAGE_BUCKET=
FIREBASE_MESSAGING_SENDER_ID=
FIREBASE_APP_ID=
```

## Desenvolvimento Local

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.
