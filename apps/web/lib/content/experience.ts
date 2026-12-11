import { z } from 'zod';

const imageMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

export const imageFileAccept = imageMimeTypes.join(',');

const bundledMediaSchema = z.object({
  kind: z.literal('bundled'),
  src: z.string().startsWith('/'),
});

const bundledVideoMediaSchema = z.object({
  kind: z.literal('bundled-video'),
  src: z.string().startsWith('/'),
  poster: z.string().startsWith('/'),
  audio: z.string().startsWith('/').optional(),
});

const localMediaSchema = z.object({
  kind: z.literal('local'),
  blobId: z.string().trim().min(1),
  fileName: z.string().trim().min(1),
  mimeType: z.enum(imageMimeTypes),
  size: z.number().int().positive(),
});

export const experienceMediaSchema = z.union([
  bundledMediaSchema,
  bundledVideoMediaSchema,
  localMediaSchema,
]);
export type ExperienceMedia = z.infer<typeof experienceMediaSchema>;

const attributionSchema = z.object({
  author: z.string().trim().min(1).max(120),
  licenseName: z.string().trim().min(1).max(60),
  licenseUrl: z.string().url().startsWith('https://').optional(),
  sourceUrl: z.string().url().startsWith('https://'),
  changes: z.string().trim().min(1).max(160),
});
export type MediaAttribution = z.infer<typeof attributionSchema>;

const assignedSentenceSchema = z.string().trim().max(160);

const prefilledTileSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('prefilled'),
  title: z.string().trim().min(1).max(60),
  alt: z.string().trim().min(1).max(160),
  sentence: assignedSentenceSchema,
  media: experienceMediaSchema,
  attribution: attributionSchema.optional(),
});

const uploadTileSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('upload'),
  label: z.string().trim().min(1).max(90),
  sentence: assignedSentenceSchema,
});

export const experienceTileSchema = z.union([prefilledTileSchema, uploadTileSchema]);
export type ExperienceTile = z.infer<typeof experienceTileSchema>;

const galleryScreenSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('gallery'),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160),
  useFirstTileAsCover: z.boolean(),
  repeatCoverInGallery: z.boolean(),
  tiles: z.array(experienceTileSchema),
});

const breathingScreenSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('breathing'),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160),
});

const externalLinkSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1).max(60),
  url: z.string().url().startsWith('https://'),
});

const gatewayScreenSchema = z.object({
  id: z.string().trim().min(1),
  type: z.literal('gateway'),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160),
  links: z.array(externalLinkSchema),
});

export const experienceScreenSchema = z.discriminatedUnion('type', [
  galleryScreenSchema,
  breathingScreenSchema,
  gatewayScreenSchema,
]);
export type ExperienceScreen = z.infer<typeof experienceScreenSchema>;
export type GalleryScreen = Extract<ExperienceScreen, { type: 'gallery' }>;

const oneLinerSettingsSchema = z.object({
  enabled: z.boolean(),
  prompt: z.string().trim().min(1).max(200),
  placeholder: z.string().trim().min(1).max(100),
});

export const experienceConfigSchema = z
  .object({
    schemaVersion: z.literal(1),
    screens: z.array(experienceScreenSchema),
    oneLiner: oneLinerSettingsSchema,
  })
  .superRefine((config, context) => {
    const screenIds = new Set<string>();
    for (const [screenIndex, screen] of config.screens.entries()) {
      if (screenIds.has(screen.id)) {
        context.addIssue({
          code: 'custom',
          path: ['screens', screenIndex, 'id'],
          message: 'Screen IDs must be unique.',
        });
      }
      screenIds.add(screen.id);
      if (screen.type !== 'gallery') continue;
      const tileIds = new Set<string>();
      for (const [tileIndex, tile] of screen.tiles.entries()) {
        if (tileIds.has(tile.id)) {
          context.addIssue({
            code: 'custom',
            path: ['screens', screenIndex, 'tiles', tileIndex, 'id'],
            message: 'Tile IDs must be unique within a screen.',
          });
        }
        tileIds.add(tile.id);
      }
      if (screen.useFirstTileAsCover && screen.tiles[0]?.type !== 'prefilled') {
        context.addIssue({
          code: 'custom',
          path: ['screens', screenIndex, 'tiles'],
          message: 'A cover needs the first tile to be a pre-filled image.',
        });
      }
    }
  });
export type ExperienceConfig = z.infer<typeof experienceConfigSchema>;

export const visitorUploadSchema = z.object({
  schemaVersion: z.literal(1),
  screenId: z.string().trim().min(1),
  tileId: z.string().trim().min(1),
  media: localMediaSchema,
});
export type VisitorUpload = z.infer<typeof visitorUploadSchema>;

export const visitorOneLinerSchema = z.object({
  value: z.string().trim().min(1).max(160),
});

/** How calm the visitor feels: 0 is not calm, 100 is completely calm. */
export const visitorCalmSchema = z.object({
  calm: z.number().int().min(0).max(100),
});
export type VisitorCalm = z.infer<typeof visitorCalmSchema>;

/**
 * One past response from the reflection screen: what the visitor saved during one visit to it.
 * A visit may answer only the calm slider (`oneLiner` is empty) or only the one-liner (`calm`
 * is null), never neither.
 */
export const visitorResponseSchema = z
  .object({
    id: z.string().min(1),
    answeredAt: z.iso.datetime(),
    calm: z.number().int().min(0).max(100).nullable(),
    oneLiner: z.string().trim().max(160),
  })
  .refine((response) => response.calm !== null || response.oneLiner.length > 0);
export type VisitorResponse = z.infer<typeof visitorResponseSchema>;

/**
 * A gallery slot the visitor cleared while personalizing: its bundled photo no longer shows, so
 * the slot waits empty for a photo of their own.
 */
export const visitorClearedSlotSchema = z.object({
  screenId: z.string().trim().min(1),
  tileId: z.string().trim().min(1),
});
export type VisitorClearedSlot = z.infer<typeof visitorClearedSlotSchema>;

/** Whether the visitor chose to personalize the galleries, which shows their upload tiles. */
export const visitorPersonalizationSchema = z.object({
  personalized: z.boolean(),
});
export type VisitorPersonalization = z.infer<typeof visitorPersonalizationSchema>;

/** The gateway that asks how calm the visitor feels and what calm is for them. */
export const reflectionScreenId = 'calm-quote';

/** The last gateway: the logo, with a choice to start over or personalize the galleries. */
export const closingScreenId = 'calm-logo';

export function createExperienceId(prefix: string): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

export function galleryUploadKey(screenId: string, tileId: string): string {
  return `${screenId}:${tileId}`;
}

export function isGalleryScreen(screen: ExperienceScreen): screen is GalleryScreen {
  return screen.type === 'gallery';
}

/** How many photos a personalized gallery shows, its upload slots included. */
export const gallerySlotCount = 4;

/**
 * The tiles a personalized gallery shows: its first bundled photos, then its upload tiles, so
 * that together they fill `gallerySlotCount` slots. Every slot can be cleared and given a photo
 * of the visitor's own.
 */
export function personalizedTiles(screen: GalleryScreen): ExperienceTile[] {
  const uploads = screen.tiles.filter((tile) => tile.type === 'upload');
  const prefilled = screen.tiles.filter((tile) => tile.type === 'prefilled');
  return [...prefilled.slice(0, Math.max(0, gallerySlotCount - uploads.length)), ...uploads];
}

/** The prompt an empty slot shows: the label of the gallery's first upload tile. */
export function galleryUploadPrompt(screen: GalleryScreen): string {
  const upload = screen.tiles.find((tile) => tile.type === 'upload');
  return upload?.type === 'upload' ? upload.label : screen.title;
}

function bundledImage(src: string): ExperienceMedia {
  return { kind: 'bundled', src };
}

function prefilledTile(
  id: string,
  title: string,
  alt: string,
  sentence: string,
  src: string,
  attribution?: MediaAttribution,
): ExperienceTile {
  return { id, type: 'prefilled', title, alt, sentence, media: bundledImage(src), attribution };
}

function pexelsPhoto(author: string, sourceUrl: string): MediaAttribution {
  return {
    author,
    licenseName: 'Pexels license',
    licenseUrl: 'https://www.pexels.com/license/',
    sourceUrl,
    changes: 'Cropped to 2:3 portrait, scaled to 1024 wide, converted to WebP.',
  };
}

/** The bundled photos are the same in every language; only the words change. */
const photos = {
  'quiet-plaza-reading': {
    src: '/media/experience/quiet-plaza-reading.webp',
    attribution: pexelsPhoto(
      'RDNE Stock project',
      'https://www.pexels.com/photo/man-in-blue-long-sleeves-shirt-lying-down-while-reading-book-5531393/',
    ),
  },
  'quiet-rainy-window': {
    src: '/media/experience/quiet-rainy-window.webp',
    attribution: pexelsPhoto(
      'Kelly Ritta',
      'https://www.pexels.com/photo/person-behind-glass-window-drinking-coffee-4581377/',
    ),
  },
  'quiet-tending-plants': {
    src: '/media/experience/quiet-tending-plants.webp',
    attribution: pexelsPhoto(
      'ROCKETMANN TEAM',
      'https://www.pexels.com/photo/woman-hand-vintage-plant-9507280/',
    ),
  },
  'quiet-park-pause': {
    src: '/media/experience/quiet-park-pause.webp',
    attribution: pexelsPhoto(
      'Wolf Art',
      'https://www.pexels.com/photo/man-doing-yoga-on-green-grass-field-13173116/',
    ),
  },
  'faces-hammock': {
    src: '/media/experience/faces-hammock.webp',
    attribution: pexelsPhoto(
      'Kampus Production',
      'https://www.pexels.com/photo/a-man-lying-down-on-a-hammock-7983229/',
    ),
  },
  'faces-denim': {
    src: '/media/experience/faces-denim.webp',
    attribution: pexelsPhoto(
      'Eyüpcan Timur',
      'https://www.pexels.com/photo/smiling-woman-in-denim-jacket-outdoors-30674304/',
    ),
  },
  'faces-joy': {
    src: '/media/experience/faces-joy.webp',
    attribution: pexelsPhoto(
      'Mitchel Onwuchuruba',
      'https://www.pexels.com/photo/joyful-portrait-of-a-smiling-teenager-outdoors-30518441/',
    ),
  },
  'faces-headscarf': {
    src: '/media/experience/faces-headscarf.webp',
    attribution: pexelsPhoto(
      'Onur Yumlu',
      'https://www.pexels.com/photo/smiling-senior-woman-with-headscarf-outdoors-40427731/',
    ),
  },
} as const;

/** A tile showing one of the bundled photos; the photo key is also the tile ID. */
function photoTile(
  photo: keyof typeof photos,
  title: string,
  alt: string,
  sentence: string,
): ExperienceTile {
  const { src, attribution } = photos[photo];
  return prefilledTile(photo, title, alt, sentence, src, attribution);
}

function prefilledVideoTile(
  id: string,
  title: string,
  alt: string,
  sentence: string,
  src: string,
  poster: string,
  audio: string,
  attribution: MediaAttribution,
): ExperienceTile {
  return {
    id,
    type: 'prefilled',
    title,
    alt,
    sentence,
    media: { kind: 'bundled-video', src, poster, audio },
    attribution,
  };
}

function uploadTile(id: string, label: string, sentence = ''): ExperienceTile {
  return { id, type: 'upload', label, sentence };
}

export const seedExperience: ExperienceConfig = {
  schemaVersion: 1,
  oneLiner: {
    enabled: true,
    prompt: 'What is calm for you?',
    placeholder: 'For me, calm is...',
  },
  screens: [
    {
      id: 'nature',
      type: 'gallery',
      title: 'Nature',
      description: 'Take a moment with the places that help you slow down.',
      useFirstTileAsCover: true,
      repeatCoverInGallery: true,
      tiles: [
        prefilledVideoTile(
          'cover-meadow',
          'Green meadow',
          'Tall grass swaying in a soft breeze.',
          'Take a breath.',
          '/media/experience/nature-meadow.webm',
          '/media/experience/nature-meadow-poster.jpg',
          '/media/experience/audio-wheat.mp3',
          {
            author: 'Matt Richmond',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/serene-green-meadow-swaying-in-soft-breeze-31160414/',
            changes: 'Scaled to 480 wide, 8 second excerpt, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-wheat',
          'Wheat field',
          'Golden wheat swaying in a gentle breeze.',
          'Take a breath.',
          '/media/experience/nature-wheat.webm',
          '/media/experience/nature-wheat-poster.jpg',
          '/media/experience/audio-wheat.mp3',
          {
            author: 'Yasar Baskurt',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/wind-blowing-through-golden-wheat-field-32508413/',
            changes: 'Scaled to 480 wide, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-valla',
          'Forest',
          'Sunlit conifer trees in a boreal forest.',
          'Let the next breath arrive on its own.',
          '/media/experience/nature-valla.webm',
          '/media/experience/nature-valla-poster.jpg',
          '/media/experience/audio-forest.mp3',
          {
            author: 'Lauri Poldre',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl: 'https://www.pexels.com/video/serene-sunlit-boreal-forest-scene-35504127/',
            changes: '12 second excerpt, scaled to 480 wide, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-brook',
          'Mountain brook',
          'A calm mountain stream flowing over smooth rocks.',
          'Take a breath.',
          '/media/experience/cover-brook.webm',
          '/media/experience/cover-brook-poster.jpg',
          '/media/experience/audio-brook.mp3',
          {
            author: 'Dr Photographer',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/serene-mountain-stream-flowing-over-rocks-38008512/',
            changes: 'Slowed to quarter speed, cropped to portrait, 8 second excerpt, muted.',
          },
        ),
        uploadTile('nature-upload', 'Add a nature photo'),
      ],
    },
    {
      id: 'quiet-moments',
      type: 'gallery',
      title: 'Quiet Moments',
      description: 'Calm can exist in the middle of everyday life.',
      useFirstTileAsCover: false,
      repeatCoverInGallery: false,
      tiles: [
        photoTile(
          'quiet-plaza-reading',
          'Calm in the Rush',
          'A man lying on a bench in a city park, reading a book held above his face.',
          'Calm in the Rush.',
        ),
        photoTile(
          'quiet-rainy-window',
          'A warm cup',
          'Someone drinking from a mug behind a rain-speckled window.',
          'A small pause can be enough.',
        ),
        photoTile(
          'quiet-tending-plants',
          'Tending plants',
          'A woman misting potted plants on shelves at home.',
          'Take your time.',
        ),
        photoTile(
          'quiet-park-pause',
          'A pause in the park',
          'A man meditating on a mat in a city park, with tall buildings behind him.',
          'Breathe where you are.',
        ),
        uploadTile('quiet-upload', 'Add a quiet moment'),
      ],
    },
    {
      id: 'friendly-faces',
      type: 'gallery',
      title: 'Relaxed Faces',
      description: 'Happy, relaxed faces to smile back at.',
      useFirstTileAsCover: false,
      repeatCoverInGallery: false,
      tiles: [
        photoTile(
          'faces-hammock',
          'Resting in a hammock',
          'A smiling man resting in a hammock with his arm behind his head.',
          'Rest is allowed.',
        ),
        photoTile(
          'faces-denim',
          'Eyes closed, smiling',
          'A young woman in a denim jacket smiling with her eyes closed.',
          'Smile, and let it settle.',
        ),
        photoTile(
          'faces-joy',
          'A big laugh',
          'A teenager laughing brightly outdoors.',
          'Joy is contagious.',
        ),
        photoTile(
          'faces-headscarf',
          'A warm smile',
          'A senior woman in a headscarf smiling warmly outdoors.',
          'Kindness shows on a face.',
        ),
        uploadTile('friendly-self-upload', 'Add a relaxed face'),
      ],
    },
    {
      id: 'take-a-breath',
      type: 'breathing',
      title: 'Take a Breath',
      description: 'Follow the gentle movement at your own pace.',
    },
    {
      id: reflectionScreenId,
      type: 'gateway',
      title: 'Your Calm Quote',
      description: '',
      links: [],
    },
    {
      id: closingScreenId,
      type: 'gateway',
      title: 'Calm in the Rush',
      description: 'Start again, or make it your own with your photos.',
      links: [],
    },
  ],
};

export const seedExperienceNl: ExperienceConfig = {
  schemaVersion: 1,
  oneLiner: {
    enabled: true,
    prompt: 'Wat is rust voor jou?',
    placeholder: 'Voor mij is rust...',
  },
  screens: [
    {
      id: 'nature',
      type: 'gallery',
      title: 'Natuur',
      description: 'Neem even de tijd voor de plekken waar je tot rust komt.',
      useFirstTileAsCover: true,
      repeatCoverInGallery: true,
      tiles: [
        prefilledVideoTile(
          'cover-meadow',
          'Groene weide',
          'Hoog gras dat zachtjes in de bries beweegt.',
          'Haal even adem.',
          '/media/experience/nature-meadow.webm',
          '/media/experience/nature-meadow-poster.jpg',
          '/media/experience/audio-wheat.mp3',
          {
            author: 'Matt Richmond',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/serene-green-meadow-swaying-in-soft-breeze-31160414/',
            changes: 'Scaled to 480 wide, 8 second excerpt, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-wheat',
          'Korenveld',
          'Goudgeel koren dat in een zachte bries beweegt.',
          'Haal adem.',
          '/media/experience/nature-wheat.webm',
          '/media/experience/nature-wheat-poster.jpg',
          '/media/experience/audio-wheat.mp3',
          {
            author: 'Yasar Baskurt',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/wind-blowing-through-golden-wheat-field-32508413/',
            changes: 'Scaled to 480 wide, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-valla',
          'Bos',
          'Zonverlichte naaldbomen in een boreaal bos.',
          'Laat de volgende adem vanzelf komen.',
          '/media/experience/nature-valla.webm',
          '/media/experience/nature-valla-poster.jpg',
          '/media/experience/audio-forest.mp3',
          {
            author: 'Lauri Poldre',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl: 'https://www.pexels.com/video/serene-sunlit-boreal-forest-scene-35504127/',
            changes: '12 second excerpt, scaled to 480 wide, muted.',
          },
        ),
        prefilledVideoTile(
          'nature-brook',
          'Bergbeek',
          'Een rustig bergbeekje dat over gladde stenen stroomt.',
          'Haal adem.',
          '/media/experience/cover-brook.webm',
          '/media/experience/cover-brook-poster.jpg',
          '/media/experience/audio-brook.mp3',
          {
            author: 'Dr Photographer',
            licenseName: 'Pexels license',
            licenseUrl: 'https://www.pexels.com/license/',
            sourceUrl:
              'https://www.pexels.com/video/serene-mountain-stream-flowing-over-rocks-38008512/',
            changes: 'Slowed to quarter speed, cropped to portrait, 8 second excerpt, muted.',
          },
        ),
        uploadTile('nature-upload', 'Voeg een natuurfoto toe'),
      ],
    },
    {
      id: 'quiet-moments',
      type: 'gallery',
      title: 'Rust Momenten',
      description: 'Rust kan bestaan midden in het dagelijks leven.',
      useFirstTileAsCover: false,
      repeatCoverInGallery: false,
      tiles: [
        photoTile(
          'quiet-plaza-reading',
          'RUST in de Reuring',
          'Een man die op een bankje in een stadspark ligt en een boek boven zijn gezicht leest.',
          'RUST in de Reuring.',
        ),
        photoTile(
          'quiet-rainy-window',
          'Een warm kopje',
          'Iemand die drinkt uit een mok achter een raam met regendruppels.',
          'Een kleine pauze kan genoeg zijn.',
        ),
        photoTile(
          'quiet-tending-plants',
          'Planten verzorgen',
          'Een vrouw die thuis potplanten op planken besproeit.',
          'Neem je tijd.',
        ),
        photoTile(
          'quiet-park-pause',
          'Een pauze in het park',
          'Een man die mediteert op een mat in een stadspark, met hoge gebouwen achter hem.',
          'Adem waar je bent.',
        ),
        uploadTile('quiet-upload', 'Voeg een rust moment toe'),
      ],
    },
    {
      id: 'friendly-faces',
      type: 'gallery',
      title: 'Ontspannen Gezichten',
      description: 'Blije, ontspannen gezichten om naar terug te lachen.',
      useFirstTileAsCover: false,
      repeatCoverInGallery: false,
      tiles: [
        photoTile(
          'faces-hammock',
          'Rusten in een hangmat',
          'Een glimlachende man die rust in een hangmat met zijn arm achter zijn hoofd.',
          'Rust mag.',
        ),
        photoTile(
          'faces-denim',
          'Ogen dicht, glimlach',
          'Een jonge vrouw in een spijkerjasje die glimlacht met haar ogen dicht.',
          'Glimlach, en laat het landen.',
        ),
        photoTile(
          'faces-joy',
          'Een grote lach',
          'Een tiener die buiten stralend lacht.',
          'Blijdschap is besmettelijk.',
        ),
        photoTile(
          'faces-headscarf',
          'Een warme glimlach',
          'Een oudere vrouw met een hoofddoek die buiten warm glimlacht.',
          'Vriendelijkheid zie je op een gezicht.',
        ),
        uploadTile('friendly-self-upload', 'Voeg een gezicht toe'),
      ],
    },
    {
      id: 'take-a-breath',
      type: 'breathing',
      title: 'Haal rustig adem',
      description: 'Volg de zachte beweging in je eigen tempo.',
    },
    {
      id: reflectionScreenId,
      type: 'gateway',
      title: 'Jouw Rust Quote',
      description: '',
      links: [],
    },
    {
      id: closingScreenId,
      type: 'gateway',
      title: 'RUST in de Reuring',
      description: "Begin opnieuw, of maak het je eigen met je foto's.",
      links: [],
    },
  ],
};
