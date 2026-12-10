import { axiosClient } from '@/api/axiosClient';

export interface SiteLogo {
  id: string;
  url: string;
  label: string;
  mimeType: string;
  size: number;
  sortOrder: number;
  active: boolean;
  createdAt: string;
}

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** The "Trusted by" logos on the website (`/admin/site-logos`). Deleting removes the stored file too. */
export const siteLogosApi = {
  list: () => unwrap<SiteLogo[]>(axiosClient.get('/admin/site-logos')),
  upload: (file: File, label: string) => {
    const body = new FormData();
    body.append('label', label);
    body.append('file', file);
    return unwrap<SiteLogo>(axiosClient.post('/admin/site-logos', body));
  },
  update: (id: string, input: { label?: string; sortOrder?: number; active?: boolean }) => unwrap<SiteLogo>(axiosClient.patch(`/admin/site-logos/${id}`, input)),
  remove: (id: string) => unwrap<null>(axiosClient.delete(`/admin/site-logos/${id}`)),
};
