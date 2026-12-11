export type ExperienceLocale = 'en' | 'nl';

export function resolveExperienceLocale(value: unknown): ExperienceLocale {
  return value === 'nl' ? 'nl' : 'en';
}

export interface InstallCopy {
  title: string;
  description: string;
  iosStepsBefore: string;
  iosStepsAfter: string;
  shareIcon: string;
  menuSteps: string;
  inAppSteps: string;
  install: string;
  notNow: string;
  gotIt: string;
}

interface VisitorCopy {
  experienceLabel: string;
  navigationLabel: string;
  preparing: string;
  choosePhotos: string;
  share: string;
  seeMore: string;
  startOver: string;
  personalize: string;
  personalizeFailed: string;
  back: string;
  next: string;
  save: string;
  clear: string;
  keepIt: string;
  remove: string;
  reflectionLabel: string;
  uploadHint: string;
  muteSound: string;
  unmuteSound: string;
  noPhotos: string;
  noScreensTitle: string;
  noScreensDescription: string;
  removePhotoTitle: string;
  removePhotoDescription: string;
  /** The removal question for a bundled photo, whose slot then waits for the visitor's own. */
  removeBundledPhotoDescription: string;
  experienceUnreadable: string;
  photoSaved: string;
  uploadSlotsFull: string;
  photosFailed: string;
  photoRemoved: string;
  photoRemoveFailed: string;
  oneLinerSaved: string;
  oneLinerCleared: string;
  oneLinerFailed: string;
  pageOf: (current: number, total: number) => string;
  galleryPhotos: (title: string) => string;
  openTile: (label: string) => string;
  removeTile: (label: string) => string;
  replaceTile: (label: string) => string;
  photosSaved: (count: number) => string;
  photosPartial: (saved: number, total: number) => string;
  install: InstallCopy;
  calm: CalmCopy;
  history: HistoryCopy;
}

/** The visitor's past responses, opened from the reflection screen. */
export interface HistoryCopy {
  open: string;
  title: string;
  description: string;
  close: string;
  failed: string;
  /** The locale for dates, such as en-GB. */
  dateLocale: string;
  today: string;
  yesterday: string;
  /** Names for the four parts of the day an answer can fall in. */
  partsOfDay: Record<PartOfDay, string>;
  /** What the week chart shows, for screen readers. */
  weekSummary: string;
  /** How many answers a day holds, read out with the day on the week chart. */
  dayAnswers: (count: number) => string;
  /** Shows older days at the end of the list. */
  showEarlier: string;
}

/** The part of the day an answer was given in, by the visitor's local clock. */
export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** The calm slider on the final reflection screen. */
export interface CalmCopy {
  question: string;
  hint: string;
  /** Level words from not calm to completely calm, one per equal stretch of the slider. */
  levels: readonly string[];
  saved: string;
  failed: string;
}

export interface RepositoryCopy {
  storageUnavailable: string;
  storageUnavailableShort: string;
  invalidImage: string;
  galleryGone: string;
  tileGone: string;
  uploadGone: string;
  titleLength: string;
  altLength: string;
  sentenceLength: string;
}

export const visitorStrings: Record<ExperienceLocale, VisitorCopy> = {
  en: {
    experienceLabel: 'Calm in the Rush experience',
    navigationLabel: 'Experience navigation',
    preparing: 'Preparing your calm moment...',
    choosePhotos: 'Choose photos from your device',
    share: 'Share',
    seeMore: 'See More',
    startOver: 'Start over',
    personalize: 'Personalize',
    personalizeFailed: 'Your choice could not be saved in this browser.',
    back: 'Back',
    next: 'Next',
    save: 'Save',
    clear: 'Clear',
    keepIt: 'Keep it',
    remove: 'Remove',
    reflectionLabel: 'Your reflection',
    uploadHint: 'Vertical format',
    muteSound: 'Mute ambient sound',
    unmuteSound: 'Unmute ambient sound',
    noPhotos: 'No photos are configured for this page yet.',
    noScreensTitle: 'No screens yet',
    noScreensDescription: 'Local administration can add the first screen for this experience.',
    removePhotoTitle: 'Remove this photo?',
    removePhotoDescription:
      'The photo is removed from this browser. The empty slot stays, so a new photo can take its place.',
    removeBundledPhotoDescription:
      'The photo leaves this page in this browser. The empty slot stays, so you can add your own photo in its place.',
    experienceUnreadable: 'Your local experience could not be read.',
    photoSaved: 'Your photo is saved in this browser.',
    uploadSlotsFull: 'No empty upload slots were available for those photos.',
    photosFailed: 'Your photos could not be saved.',
    photoRemoved: 'The photo was removed.',
    photoRemoveFailed: 'The photo could not be removed.',
    oneLinerSaved: 'Your one-liner is saved in this browser.',
    oneLinerCleared: 'Your one-liner was cleared.',
    oneLinerFailed: 'Your one-liner could not be saved.',
    calm: {
      question: 'How calm do you feel right now?',
      hint: 'Slide the face to answer',
      levels: ['Not calm', 'A little calm', 'Calm', 'Very calm', 'Completely calm'],
      saved: 'Saved in this browser',
      failed: 'Your answer could not be saved.',
    },
    history: {
      open: 'Your past responses',
      title: 'Your past responses',
      description: 'Kept only in this browser.',
      close: 'Close',
      failed: 'Your past responses could not be read.',
      dateLocale: 'en-GB',
      today: 'Today',
      yesterday: 'Yesterday',
      partsOfDay: {
        morning: 'Morning',
        afternoon: 'Afternoon',
        evening: 'Evening',
        night: 'Night',
      },
      weekSummary: 'Your average calm on each of the last 7 days. Pick a day to see its answers.',
      dayAnswers: (count) => (count === 1 ? '1 answer' : `${count} answers`),
      showEarlier: 'Show earlier',
    },
    pageOf: (current, total) => `Page ${current} of ${total}`,
    galleryPhotos: (title) => `${title} photos`,
    openTile: (label) => `Open ${label}`,
    removeTile: (label) => `Remove ${label}`,
    replaceTile: (label) => `Replace ${label}`,
    photosSaved: (count) =>
      count === 1
        ? '1 photo is saved in this browser.'
        : `${count} photos are saved in this browser.`,
    photosPartial: (saved, total) => `${saved} of ${total} photos are saved in this browser.`,
    install: {
      title: 'Install Calm in the Rush',
      description: 'Open it full screen whenever you need a quiet minute.',
      iosStepsBefore: 'Tap',
      iosStepsAfter: 'then choose Add to Home Screen.',
      shareIcon: 'Share',
      menuSteps: 'Open the browser menu and choose Install app or Add to Home screen.',
      inAppSteps: 'Open this page in Safari or Chrome, then add it to your home screen.',
      install: 'Install app',
      notNow: 'Not now',
      gotIt: 'Got it',
    },
  },
  nl: {
    experienceLabel: 'RUST in de Reuring-ervaring',
    navigationLabel: 'Ervaringsnavigatie',
    preparing: 'Je rustmoment wordt voorbereid...',
    choosePhotos: "Kies foto's van je apparaat",
    share: 'Delen',
    seeMore: 'Bekijk meer',
    startOver: 'Opnieuw beginnen',
    personalize: 'Personaliseren',
    personalizeFailed: 'Je keuze kon niet in deze browser worden bewaard.',
    back: 'Terug',
    next: 'Volgende',
    save: 'Opslaan',
    clear: 'Wissen',
    keepIt: 'Bewaren',
    remove: 'Verwijderen',
    reflectionLabel: 'Jouw reflectie',
    uploadHint: 'Verticaal formaat',
    muteSound: 'Omgevingsgeluid dempen',
    unmuteSound: 'Omgevingsgeluid inschakelen',
    noPhotos: "Voor deze pagina zijn nog geen foto's ingesteld.",
    noScreensTitle: 'Nog geen schermen',
    noScreensDescription:
      'Via lokaal beheer kan het eerste scherm voor deze ervaring worden toegevoegd.',
    removePhotoTitle: 'Deze foto verwijderen?',
    removePhotoDescription:
      'De foto wordt uit deze browser verwijderd. De lege plek blijft, zodat je een nieuwe foto kunt toevoegen.',
    removeBundledPhotoDescription:
      'De foto verdwijnt in deze browser van deze pagina. De lege plek blijft, zodat je er je eigen foto kunt plaatsen.',
    experienceUnreadable: 'Je lokale ervaring kon niet worden gelezen.',
    photoSaved: 'Je foto is opgeslagen in deze browser.',
    uploadSlotsFull: "Er zijn geen lege uploadplekken meer voor die foto's.",
    photosFailed: "Je foto's konden niet worden opgeslagen.",
    photoRemoved: 'De foto is verwijderd.',
    photoRemoveFailed: 'De foto kon niet worden verwijderd.',
    oneLinerSaved: 'Je oneliner is opgeslagen in deze browser.',
    oneLinerCleared: 'Je oneliner is gewist.',
    oneLinerFailed: 'Je oneliner kon niet worden opgeslagen.',
    calm: {
      question: 'Hoe rustig voel je je nu?',
      hint: 'Schuif het gezicht om te antwoorden',
      levels: ['Niet rustig', 'Een beetje rustig', 'Rustig', 'Heel rustig', 'Helemaal rustig'],
      saved: 'Opgeslagen in deze browser',
      failed: 'Je antwoord kon niet worden opgeslagen.',
    },
    history: {
      open: 'Je eerdere antwoorden',
      title: 'Je eerdere antwoorden',
      description: 'Alleen bewaard in deze browser.',
      close: 'Sluiten',
      failed: 'Je eerdere antwoorden konden niet worden gelezen.',
      dateLocale: 'nl-NL',
      today: 'Vandaag',
      yesterday: 'Gisteren',
      partsOfDay: { morning: 'Ochtend', afternoon: 'Middag', evening: 'Avond', night: 'Nacht' },
      weekSummary:
        'Je gemiddelde rust op elk van de afgelopen 7 dagen. Kies een dag om de antwoorden te zien.',
      dayAnswers: (count) => (count === 1 ? '1 antwoord' : `${count} antwoorden`),
      showEarlier: 'Eerder tonen',
    },
    pageOf: (current, total) => `Pagina ${current} van ${total}`,
    galleryPhotos: (title) => `${title}-foto's`,
    openTile: (label) => `${label} openen`,
    removeTile: (label) => `${label} verwijderen`,
    replaceTile: (label) => `${label} vervangen`,
    photosSaved: (count) =>
      count === 1
        ? '1 foto is opgeslagen in deze browser.'
        : `${count} foto's zijn opgeslagen in deze browser.`,
    photosPartial: (saved, total) =>
      `${saved} van ${total} foto's zijn opgeslagen in deze browser.`,
    install: {
      title: 'Installeer RUST in de Reuring',
      description: 'Open het schermvullend wanneer je een rustige minuut nodig hebt.',
      iosStepsBefore: 'Tik op',
      iosStepsAfter: 'en kies Zet op beginscherm.',
      shareIcon: 'Deel',
      menuSteps: 'Open het browsermenu en kies App installeren of Toevoegen aan startscherm.',
      inAppSteps: 'Open deze pagina in Safari of Chrome en zet hem daarna op je beginscherm.',
      install: 'Installeer app',
      notNow: 'Niet nu',
      gotIt: 'Begrepen',
    },
  },
};

export const repositoryStrings: Record<ExperienceLocale, RepositoryCopy> = {
  en: {
    storageUnavailable: 'Browser storage is not available in this environment.',
    storageUnavailableShort: 'Browser storage is not available.',
    invalidImage: 'Choose a JPEG, PNG, WebP, or AVIF image.',
    galleryGone: 'That gallery screen is no longer available.',
    tileGone: 'That pre-filled tile is no longer available.',
    uploadGone: 'That photo upload space is no longer available.',
    titleLength: 'Tile title must be between 1 and 60 characters.',
    altLength: 'Image description must be between 1 and 160 characters.',
    sentenceLength: 'Assigned sentence must be 160 characters or fewer.',
  },
  nl: {
    storageUnavailable: 'Browseropslag is niet beschikbaar in deze omgeving.',
    storageUnavailableShort: 'Browseropslag is niet beschikbaar.',
    invalidImage: 'Kies een JPEG-, PNG-, WebP- of AVIF-afbeelding.',
    galleryGone: 'Dat galerijscherm is niet meer beschikbaar.',
    tileGone: 'Die vooraf ingevulde tegel is niet meer beschikbaar.',
    uploadGone: "Die uploadplek voor foto's is niet meer beschikbaar.",
    titleLength: 'De tegeltitel moet tussen 1 en 60 tekens lang zijn.',
    altLength: 'De fotobeschrijving moet tussen 1 en 160 tekens lang zijn.',
    sentenceLength: 'De bijbehorende zin mag maximaal 160 tekens lang zijn.',
  },
};
