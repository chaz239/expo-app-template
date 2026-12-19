import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasSupabase } from '@/constants/config';
import { useSession } from '@/features/auth/hooks/use-session';
import type { GolfEvent, Organization, Scorecard } from '@/features/scoring/types';

import { club } from '../api';
import { clubKeys } from '../keys';
import type {
  CourseInput,
  EventInput,
  NewOrganization,
  PlayerInput,
  ReviewInput,
} from '../repository';

const READING_POLL_MS = 3000;

export function useOrganization() {
  const { isSignedIn, isLoading } = useSession();
  const enabled = !hasSupabase || isSignedIn;
  const query = useQuery({
    queryKey: clubKeys.organization,
    queryFn: club.getOrganization,
    enabled,
  });
  return {
    organization: query.data ?? null,
    isLoading: (hasSupabase && isLoading) || (enabled && query.isLoading),
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useCourses(organizationId: string | undefined) {
  const query = useQuery({
    queryKey: clubKeys.courses(organizationId ?? ''),
    queryFn: () => club.listCourses(organizationId ?? ''),
    enabled: Boolean(organizationId),
  });
  return { courses: query.data ?? [], isLoading: query.isLoading, isError: query.isError };
}

export function usePlayers(organizationId: string | undefined) {
  const query = useQuery({
    queryKey: clubKeys.players(organizationId ?? ''),
    queryFn: () => club.listPlayers(organizationId ?? ''),
    enabled: Boolean(organizationId),
  });
  return { players: query.data ?? [], isLoading: query.isLoading, isError: query.isError };
}

export function useEvents(organizationId: string | undefined) {
  const query = useQuery({
    queryKey: clubKeys.events(organizationId ?? ''),
    queryFn: () => club.listEvents(organizationId ?? ''),
    enabled: Boolean(organizationId),
  });
  return {
    events: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}

function isInFlight(card: Scorecard): boolean {
  return card.status === 'reading';
}

export function useScorecards(eventId: string | undefined) {
  const query = useQuery({
    queryKey: clubKeys.scorecards(eventId ?? ''),
    queryFn: () => club.listScorecards(eventId ?? ''),
    enabled: Boolean(eventId),
    refetchInterval: (current) =>
      (current.state.data ?? []).some(isInFlight) ? READING_POLL_MS : false,
  });
  return {
    scorecards: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}

export function useCardPhoto(scorecard: Scorecard | undefined) {
  const query = useQuery({
    queryKey: clubKeys.photo(scorecard?.id ?? '', scorecard?.imagePath ?? null),
    queryFn: () => (scorecard ? club.photoUrl(scorecard) : Promise.resolve(null)),
    enabled: Boolean(scorecard?.imagePath),
    staleTime: 45 * 60 * 1000,
  });
  return query.data ?? null;
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewOrganization) => club.createOrganization(input),
    onSuccess: (organization) => {
      queryClient.setQueryData(clubKeys.organization, organization);
    },
  });
}

export function useJoinOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => club.joinOrganization(code),
    onSuccess: (organization) => {
      queryClient.setQueryData(clubKeys.organization, organization);
    },
  });
}

export function useSetRetainPhotos(organization: Organization | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (retain: boolean) =>
      organization ? club.setRetainCardPhotos(organization.id, retain) : Promise.resolve(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.organization });
    },
  });
}

export function useSaveCourse(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CourseInput) => club.saveCourse(organizationId ?? '', input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.courses(organizationId ?? '') });
    },
  });
}

export function useDeleteCourse(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => club.deleteCourse(courseId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.courses(organizationId ?? '') });
    },
  });
}

export function useSavePlayer(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlayerInput) => club.savePlayer(organizationId ?? '', input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.players(organizationId ?? '') });
    },
  });
}

export function useDeletePlayer(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (playerId: string) => club.deletePlayer(playerId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.players(organizationId ?? '') });
    },
  });
}

export function useCreateEvent(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EventInput) => club.createEvent(organizationId ?? '', input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.events(organizationId ?? '') });
    },
  });
}

export function useDeleteEvent(organizationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => club.deleteEvent(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.events(organizationId ?? '') });
    },
  });
}

export function useSetEventStatus(organization: Organization | null, event: GolfEvent | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (finalize: boolean) =>
      organization && event
        ? club.setEventStatus(organization, event.id, finalize)
        : Promise.resolve(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.events(organization?.id ?? '') });
      await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(event?.id ?? '') });
    },
  });
}

export function useReadScorecard(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scorecardId: string) => club.readScorecard(scorecardId),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(eventId) });
    },
  });
}

export function useSaveReview(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReviewInput) => club.saveReview(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(eventId) });
    },
  });
}

export function useDeleteScorecard(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scorecard: Scorecard) => club.deleteScorecard(scorecard),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(eventId) });
    },
  });
}
