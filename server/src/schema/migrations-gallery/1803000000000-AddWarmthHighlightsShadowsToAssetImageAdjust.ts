import { Kysely, sql } from 'kysely';

// Three more sliders of the editor's Adjust panel (specs/2026-12-31-editor-warmth-highlights-shadows-design.md).
export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "asset_image_adjust"
      ADD "warmth" double precision NOT NULL DEFAULT 0,
      ADD "highlights" double precision NOT NULL DEFAULT 0,
      ADD "shadows" double precision NOT NULL DEFAULT 0;
  `.execute(db);
}

// The older Gallery cannot render the three, so their values are dropped. An edited file keeps them baked in until it is
// rendered again.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE "asset_image_adjust"
      DROP COLUMN "warmth",
      DROP COLUMN "highlights",
      DROP COLUMN "shadows";
  `.execute(db);
}
