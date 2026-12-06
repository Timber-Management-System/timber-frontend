import { useT } from '@/web-requirements/wr-08-multi-language';

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function useText(): Translate {
  return useT() as unknown as Translate;
}