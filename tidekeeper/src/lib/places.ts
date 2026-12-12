// Real photographs, used only where a guest should recognise a real place.
// All from Wikimedia Commons under open licences; graded to one warm family in
// scripts/photos.py. The reef itself is never a photo: it's drawn live.

export interface PlacePhoto {
  src: string;
  /** a small square crop for list rows */
  thumb: string;
  alt: string;
  place: string;
  credit: string;
  license: string;
  page: string;
}

const p = (key: string, rest: Omit<PlacePhoto, "src" | "thumb">): PlacePhoto => ({
  src: `/photos/${key}.jpg`,
  thumb: `/photos/thumbs/${key}.jpg`,
  ...rest,
});

export const PHOTOS = {
  sagesse: p("sagesse", {
    alt: "La Sagesse beach: pale sand, calm water and palms along the bay",
    place: "La Sagesse, Grenada",
    credit: "Stefan und Bille",
    license: "CC BY-SA 3.0",
    page: "https://commons.wikimedia.org/wiki/File:Grenada_La_Sagesse_-_panoramio.jpg",
  }),
  split: p("split", {
    alt: "La Sagesse bay seen half above and half below the water",
    place: "La Sagesse, Grenada",
    credit: "Stefan und Bille",
    license: "CC BY-SA 3.0",
    page: "https://commons.wikimedia.org/wiki/File:Grenada_La_Sagesse_-_panoramio_-_Stefan_und_Bille.jpg",
  }),
  nursery: p("nursery", {
    alt: "A coral tree nursery: staghorn fragments hanging from the arms of an underwater frame",
    place: "A coral tree nursery",
    credit: "NOAA",
    license: "Public domain",
    page: "https://commons.wikimedia.org/wiki/File:Acropora,_guarder%C3%ADa_artificial.jpg",
  }),
  molinere: p("molinere", {
    alt: "Vicissitudes, a ring of figures holding hands on the sea floor at Molinere",
    place: "Molinere Bay, Grenada",
    credit: "SunCat",
    license: "CC BY 2.0",
    page: "https://commons.wikimedia.org/wiki/File:Vicissitudes,_Grenada_Underwater_Sculptures_(SunCat)_-_Flickr.jpg",
  }),
  mangroves: p("mangroves", {
    alt: "Red mangroves on their arching roots at the edge of clear water",
    place: "Red mangroves",
    credit: "iNaturalist contributor",
    license: "CC0",
    page: "https://commons.wikimedia.org/wiki/File:Red_mangrove_imported_from_iNaturalist_photo_255532969_on_27_February_2024.jpg",
  }),
  market: p("market", {
    alt: "Umbrellas and stalls in the market square of St George's",
    place: "St George's, Grenada",
    credit: "Stabbur's Master",
    license: "CC BY-SA 2.0",
    page: "https://commons.wikimedia.org/wiki/File:St._George%27s,_Grenada_-_50591353337.jpg",
  }),
  nesting: p("nesting", {
    alt: "A leatherback turtle nesting on a dark beach at dusk",
    place: "Grande Riviere, Trinidad",
    credit: "Jordan Beard",
    license: "CC BY-SA 4.0",
    page: "https://commons.wikimedia.org/wiki/File:Leatherback_turtle_nesting_in_Grande_Riviere.jpg",
  }),
} satisfies Record<string, PlacePhoto>;

export type PhotoKey = keyof typeof PHOTOS;

/** The place behind each outing and habit, where there is one. */
export const ACTION_PHOTO: Partial<Record<string, PhotoKey>> = {
  nursery: "nursery",
  sculptures: "molinere",
  mangroves: "mangroves",
  "beach-clean": "sagesse",
  market: "market",
  turtles: "nesting",
};

/** The demo's sample proof photos (public/proofs), as a guest might snap them. */
export const PROOF_CREDITS = [
  { what: "Sunscreen label", credit: "Medicalfools", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Sunbum_sunscreen_spf_30.jpg" },
  { what: "Empty plate", credit: "SWT666", license: "CC BY 4.0", page: "https://commons.wikimedia.org/wiki/File:Empty_plate_with_fork.jpg" },
  { what: "Grenada nutmeg", credit: "O. Mustafin", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:NutmegsGrenada14.jpg" },
];
