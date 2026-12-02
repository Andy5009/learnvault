export type PublicResource = {
  resource_id: number;
  title: string;
  subject_name: string;
  level_name: string | null;
  type_name: string;
  description: string | null;
  instructor: string | null;
};

export type PublicSubject = {
  subject_id: number;
  subject_name: string;
  description: string | null;
};

export async function fetchPublicItems<T>(endpoint: 'resources' | 'subjects') {
  const response = await fetch(`/api/${endpoint}`, { cache: 'no-store' });
  const result = await response.json() as { items?: T[]; error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? 'Unable to load public learning content.');
  }
  if (!Array.isArray(result.items)) {
    throw new Error('The LearnVault API returned an invalid response.');
  }

  return result.items;
}
