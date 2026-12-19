import type { CourseInput } from '@/features/club/repository';
import {
  defaultPar,
  defaultStrokeIndex,
  isStrokeIndexValid,
} from '@/features/scoring/course-defaults';
import type { Course, HoleCount } from '@/features/scoring/types';

const MIN_SLOPE = 55;
const MAX_SLOPE = 155;
const MIN_RATING = 20;
const MAX_RATING = 90;
const MIN_PAR = 3;
const MAX_PAR = 6;

export type CourseForm = {
  name: string;
  teeName: string;
  holes: HoleCount;
  rating: string;
  slope: string;
  par: string[];
  strokeIndex: string[];
};

export type CourseCheck = {
  parValid: boolean;
  indexValid: boolean;
  ratingValid: boolean;
  input: CourseInput | null;
};

type Rating = { courseRating: number | null; slope: number | null };

export function initialForm(course: Course | null): CourseForm {
  if (!course) {
    return {
      name: '',
      teeName: '',
      holes: 18,
      rating: '',
      slope: '',
      par: defaultPar(18).map(String),
      strokeIndex: defaultStrokeIndex(18).map(String),
    };
  }
  return {
    name: course.name,
    teeName: course.teeName,
    holes: course.holes,
    rating: course.courseRating === null ? '' : course.courseRating.toFixed(1),
    slope: course.slope === null ? '' : String(course.slope),
    par: course.par.map(String),
    strokeIndex: course.strokeIndex.map(String),
  };
}

export function withHoles(form: CourseForm, holes: HoleCount): CourseForm {
  return {
    ...form,
    holes,
    par: defaultPar(holes).map(String),
    strokeIndex: defaultStrokeIndex(holes).map(String),
  };
}

function toWholeNumbers(values: readonly string[]): number[] {
  return values.map((value) =>
    value.trim().length === 0 ? Number.NaN : Math.trunc(Number(value)),
  );
}

function inRange(value: number, min: number, max: number): boolean {
  return !Number.isNaN(value) && value >= min && value <= max;
}

function parseRating(rating: string, slope: string): Rating | null {
  if (rating.trim().length === 0 && slope.trim().length === 0) {
    return { courseRating: null, slope: null };
  }
  const ratingValue = rating.trim().length === 0 ? Number.NaN : Number(rating.replace(',', '.'));
  const slopeValue = slope.trim().length === 0 ? Number.NaN : Math.trunc(Number(slope));
  if (!inRange(ratingValue, MIN_RATING, MAX_RATING) || !inRange(slopeValue, MIN_SLOPE, MAX_SLOPE)) {
    return null;
  }
  return { courseRating: Math.round(ratingValue * 10) / 10, slope: slopeValue };
}

export function checkForm(form: CourseForm, id: string | undefined): CourseCheck {
  const par = toWholeNumbers(form.par);
  const strokeIndex = toWholeNumbers(form.strokeIndex);
  const parValid = par.every((value) => inRange(value, MIN_PAR, MAX_PAR));
  const indexValid = isStrokeIndexValid(strokeIndex, form.holes);
  const rating = parseRating(form.rating, form.slope);
  const valid = form.name.trim().length > 0 && parValid && indexValid && rating !== null;
  return {
    parValid,
    indexValid,
    ratingValid: rating !== null,
    input:
      valid && rating
        ? {
            id,
            name: form.name.trim(),
            teeName: form.teeName.trim(),
            holes: form.holes,
            par,
            strokeIndex,
            ...rating,
          }
        : null,
  };
}
