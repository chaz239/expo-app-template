import { hasSupabase } from '@/constants/config';

import { localRepository } from './local';
import { remoteRepository } from './remote';
import type { ClubRepository } from './repository';

export const club: ClubRepository = hasSupabase ? remoteRepository : localRepository;
