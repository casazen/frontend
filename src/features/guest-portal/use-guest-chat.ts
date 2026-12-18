import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import type { GuestThread } from '@/types/guest-message.types';

export const channelLabels = {
  it: { open: 'Apri {channel} per rispondere sul canale', local: 'Chat privata con l’host in CasaZen' },
  en: { open: 'Open {channel} to reply on the booking channel', local: 'Private chat with your host in CasaZen' },
  de: { open: '{channel} öffnen und über das Buchungsportal antworten', local: 'Privater Chat mit dem Gastgeber in CasaZen' },
  fr: { open: 'Ouvrir {channel} pour répondre sur la plateforme', local: 'Conversation privée avec votre hôte sur CasaZen' },
  es: { open: 'Abrir {channel} para responder en el canal de reserva', local: 'Chat privado con el anfitrión en CasaZen' },
} as const;

export const chatLabels = {
  it: { handoff: 'Scrivi all’host', guest: 'Tu', host: 'Host', assistant: 'Assistente automatico', automation: 'Messaggio automatico' },
  en: { handoff: 'Write to the host', guest: 'You', host: 'Host', assistant: 'Automatic assistant', automation: 'Automatic message' },
  de: { handoff: 'Gastgeber kontaktieren', guest: 'Du', host: 'Gastgeber', assistant: 'Automatischer Assistent', automation: 'Automatische Nachricht' },
  fr: { handoff: 'Écrire à l’hôte', guest: 'Vous', host: 'Hôte', assistant: 'Assistant automatique', automation: 'Message automatique' },
  es: { handoff: 'Escribir al anfitrión', guest: 'Tú', host: 'Anfitrión', assistant: 'Asistente automático', automation: 'Mensaje automático' },
} as const;

export function useGuestChat(path: string, language: string) {
  const [input, setInput] = useState('');
  const [requestHost, setRequestHost] = useState(false);
  const key = useRef<string | null>(null);
  const endpoint = `${path}/chat`;
  const thread = useQuery({
    queryKey: ['guest-portal-chat', endpoint],
    queryFn: ({ signal }) => ApiClient.get<GuestThread>(endpoint, undefined, { public: true, signal }),
    refetchInterval: 5_000,
    gcTime: 0,
    retry: false,
  });
  const send = useMutation({
    mutationFn: ({ text, id }: { text: string; id: string }) =>
      ApiClient.post(endpoint, { text, requestHost, language }, { public: true, headers: { 'Idempotency-Key': id } }),
    onSuccess: () => {
      key.current = null;
      setInput('');
      setRequestHost(false);
      void thread.refetch();
    },
  });
  return {
    thread, send, input, requestHost,
    type(value: string) {
      key.current = null;
      setInput(value);
      send.reset();
    },
    askHost(value: boolean) {
      key.current = null;
      setRequestHost(value);
      send.reset();
    },
    submit(event?: FormEvent<HTMLFormElement>) {
      event?.preventDefault();
      if (!input.trim() || send.isPending) return;
      // One key per typed message: a retry after a network error must not write the message twice.
      key.current ??= crypto.randomUUID();
      send.mutate({ text: input.trim(), id: key.current });
    },
  };
}
