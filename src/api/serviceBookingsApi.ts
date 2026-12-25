import { axiosClient } from './axiosClient';
import type { WorkspacePage } from './workspaceApi';

/** One workspace's services and bookings, for support. The only change is confirming or cancelling a booking, which the API audits. */
const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

export interface WorkspaceService {
  id: string;
  name: string;
  status: string;
  price: number | null;
  currency: string;
  priceUnit: string;
  durationMinutes: number | null;
  branch: string | null;
  category: string | null;
  resourceName: string | null;
  bookings: number;
  createdAt: string;
}
export interface WorkspaceServiceResource {
  id: string;
  name: string;
  kind: string;
  capacity: number | null;
}
export type ServiceBookingStatus = 'requested' | 'confirmed' | 'cancelled' | 'done';
export interface WorkspaceServiceBooking {
  id: string;
  code: string;
  serviceName: string;
  status: ServiceBookingStatus;
  holdExpired: boolean;
  source: string;
  startsAt: string;
  endsAt: string;
  timezone: string | null;
  quantity: number;
  guests: number | null;
  customerName: string | null;
  customerPhone: string | null;
  resourceName: string | null;
  createdAt: string;
}

export const serviceBookingsApi = {
  services: (organizationId: string, params: { page: number; search?: string; status?: string }) =>
    unwrap<WorkspacePage<WorkspaceService> & { resources: WorkspaceServiceResource[] }>(axiosClient.get(`/admin/organizations/${organizationId}/services`, { params })),
  bookings: (organizationId: string, params: { page: number; search?: string; status?: string }) =>
    unwrap<WorkspacePage<WorkspaceServiceBooking>>(axiosClient.get(`/admin/organizations/${organizationId}/service-bookings`, { params })),
  setStatus: (organizationId: string, bookingId: string, status: 'confirmed' | 'cancelled') =>
    unwrap<{ id: string; code: string; status: ServiceBookingStatus }>(axiosClient.patch(`/admin/organizations/${organizationId}/service-bookings/${bookingId}`, { status })),
};
