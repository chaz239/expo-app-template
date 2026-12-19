export const clubKeys = {
  all: ['club'] as const,
  organization: ['club', 'organization'] as const,
  courses: (organizationId: string) => ['club', 'courses', organizationId] as const,
  players: (organizationId: string) => ['club', 'players', organizationId] as const,
  events: (organizationId: string) => ['club', 'events', organizationId] as const,
  scorecards: (eventId: string) => ['club', 'scorecards', eventId] as const,
  photo: (scorecardId: string, path: string | null) =>
    ['club', 'photo', scorecardId, path] as const,
};
