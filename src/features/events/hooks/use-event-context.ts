import {
  useCourses,
  useEvents,
  useOrganization,
  usePlayers,
  useScorecards,
} from '@/features/club/hooks/use-club';

export function useEventContext(eventId: string) {
  const { organization, isLoading: organizationLoading } = useOrganization();
  const { events, isLoading: eventsLoading } = useEvents(organization?.id);
  const { courses, isLoading: coursesLoading } = useCourses(organization?.id);
  const { players } = usePlayers(organization?.id);
  const scorecards = useScorecards(eventId);
  const event = events.find((item) => item.id === eventId);
  const course = courses.find((item) => item.id === event?.courseId);
  return {
    organization,
    event,
    course,
    players,
    scorecards: scorecards.scorecards,
    refetchScorecards: scorecards.refetch,
    isRefetching: scorecards.isRefetching,
    isLoading: organizationLoading || eventsLoading || coursesLoading || scorecards.isLoading,
  };
}
