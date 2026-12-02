export type PublicResource = {
  resource_id: number;
  subject_id?: number;
  title: string;
  subject_name: string;
  level_name: string | null;
  type_name: string;
  description: string | null;
  instructor: string | null;
  can_download?: boolean;
  files?: PublicResourceFile[];
};

export type PublicResourceFile = {
  file_id: number;
  file_name: string;
  file_type: string;
  file_size: number;
};

export type PublicSubject = {
  subject_id: number;
  subject_name: string;
  description: string | null;
};

export async function fetchPublicItems<T>(endpoint: 'resources' | 'subjects') {
  const url = endpoint === 'resources' ? '/api/resources?status=approved' : '/api/subjects';
  const response = await fetch(url, { cache: 'no-store' });
  const result = await response.json() as { items?: T[]; error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? 'Unable to load public learning content.');
  }
  if (!Array.isArray(result.items)) {
    throw new Error('The LearnVault API returned an invalid response.');
  }

  return result.items;
}
