import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { createPool } from "./index.ts";
import { generateRoundRobinPairs } from "../lib/tournament.ts";

function loadEnvLocal() {
  for (const name of [".env.local", ".env"]) {
    try {
      const text = readFileSync(resolve(process.cwd(), name), "utf8");
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) process.env[key] = val;
      }
    } catch {
      // ignore missing env files
    }
  }
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const POOL_TEAMS: Record<string, Array<{ name: string; short: string; players: string[] }>> = {
  "Pool A": [
    { name: "Mahaputra Utama", short: "MPU", players: ["Raka Pratama", "Dimas Arya", "Bagas Wijaya", "Fajar Nugroho", "Reza Mahendra", "Ilham Saputra", "Andi Kusuma", "Bima Santoso"] },
    { name: "Garuda Perkasa", short: "GRP", players: ["Yusuf Hidayat", "Daffa Putra", "Rizky Ramadhan", "Farhan Hakim", "Satria Wibowo", "Hendra Gunawan", "Taufik Akbar", "Naufal Aziz"] },
    { name: "Rajawali VC", short: "RJW", players: ["Aldi Kurniawan", "Galih Setiawan", "Kevin Firmansyah", "Arif Rahman", "Bayu Prasetyo", "Eko Wahyudi", "Yoga Permana", "Candra Wijaya"] },
    { name: "Bintang Muda", short: "BTM", players: ["Zaki Alfarizi", "Rendi Syahputra", "Iqbal Maulana", "Wahyu Utomo", "Gilang Pamungkas", "Surya Darma", "Adit Pratama", "Rio Febrian"] },
  ],
  "Pool B": [
    { name: "Cakrawala Volley", short: "CKW", players: ["Rama Wijaya", "Hafiz Karim", "Dion Pradana", "Vito Saputra", "Rizal Fadilah", "Agung Nugroho", "Tegar Santoso", "Beni Kurnia"] },
    { name: "Surya Kencana", short: "SRK", players: ["Fikri Haikal", "Aji Pangestu", "Denny Suryadi", "Miko Setiawan", "Irfan Hakim", "Pandi Saputra", "Lutfi Rahman", "Roni Wijaya"] },
    { name: "Tunas Harapan", short: "TNH", players: ["Oki Pratama", "Sandi Kurniawan", "Eza Maulana", "Fadli Ramadhan", "Ardiansyah", "Novan Putra", "Kiki Hidayat", "Dwi Santoso"] },
    { name: "Pahlawan VC", short: "PHL", players: ["Gerry Mahendra", "Alvin Wijaya", "Rafi Ahmad", "Tio Nugroho", "Heri Susanto", "Yogi Pratama", "Niko Saputra", "Danu Permadi"] },
  ],
  "Pool C": [
    { name: "Nusantara Spike", short: "NST", players: ["Budi Santoso", "Rian Hidayat", "Joko Susilo", "Adi Nugroho", "Feri Irawan", "Sigit Pramono", "Wawan Setiawan", "Toni Kusuma"] },
    { name: "Putra Mandiri", short: "PTM", players: ["Riko Fernando", "Hadi Wijaya", "Arga Pratama", "Soni Kurniawan", "Yuda Saputra", "Erik Maulana", "Nando Putra", "Darmawan"] },
    { name: "Gelora Timur", short: "GLT", players: ["Asep Sunandar", "Ujang Supriatna", "Dedi Mizwar", "Cecep Rahman", "Yayan Ruhian", "Iwan Fals", "Ecep Hidayat", "Tatang Sutarna"] },
    { name: "Karya Bhakti", short: "KRB", players: ["Seno Aji", "Panji Gumilar", "Bintang Timur", "Krisna Murti", "Genta Buana", "Sakti Wibowo", "Raka Bumi", "Pramono"] },
  ],
  "Pool D": [
    { name: "Elang Barat", short: "ELB", players: ["Andre Taulany", "Sule Sutisna", "Parto Patrio", "Azis Gagap", "Wendy Cagur", "Denny Cagur", "Raffi Putra", "Baim Pratama"] },
    { name: "Sinar Pagi VC", short: "SNP", players: ["Catur Wibowo", "Damar Jati", "Endra Gunawan", "Fandi Ahmad", "Gatot Subroto", "Haris Munandar", "Indra Lesmana", "Jati Kusuma"] },
    { name: "Samudra Raya", short: "SMR", players: ["Karim Benzema", "Lukas Podolski", "Miroslav Klose", "Nuri Sahin", "Oktavianus", "Prasetya Adi", "Qori Rahman", "Radit Dika"] },
    { name: "Khatulistiwa", short: "KHT", players: ["Sabda Alam", "Taufan Badai", "Umar Bakri", "Vino Bastian", "Wisnu Wardhana", "Xavier Putra", "Yanto Basna", "Zainal Abidin"] },
  ],
};

const POSITIONS = ["Outside Hitter", "Opposite", "Middle Blocker", "Setter", "Outside Hitter", "Middle Blocker", "Libero", "Opposite"];

async function main() {
  loadEnvLocal();
  const pool = createPool();
  try {
    const existing = await pool.query(`SELECT id FROM tournaments LIMIT 1`);
    if (existing.rowCount && existing.rowCount > 0) {
      console.log("Database already seeded. Skipping.");
      return;
    }

    await pool.query("BEGIN");

    // 1. Seed users (admin, 2 referees, 1 sample team manager)
    const adminRes = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin') RETURNING id`,
      ["Panitia Pusat Mahaputra", "admin@mahaputra.id", hashPassword("admin123")]
    );
    const ref1Res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'referee') RETURNING id`,
      ["Wasit Hendra (Lap 1)", "wasit1@mahaputra.id", hashPassword("wasit123")]
    );
    const ref2Res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'referee') RETURNING id`,
      ["Wasit Rina (Lap 2)", "wasit2@mahaputra.id", hashPassword("wasit123")]
    );
    const mgrRes = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'team_manager') RETURNING id`,
      ["Manajer Mahaputra Utama", "manajer@mahaputra.id", hashPassword("manajer123")]
    );

    const adminId = adminRes.rows[0].id as string;
    const ref1Id = ref1Res.rows[0].id as string;
    const ref2Id = ref2Res.rows[0].id as string;
    const mgrId = mgrRes.rows[0].id as string;

    // 2. Site content (CMS)
    await pool.query(
      `INSERT INTO site_content (id, hero_title, hero_subtitle, about_title, about_body, gor_name, gor_address, maps_embed_url, contact_name, contact_phone, contact_email, announcement, sponsors, gallery)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        "Turnamen Voli Indoor Mahaputra Ende",
        "Platform resmi klub bola voli Maha Putra Ende (Kabupaten Ende, Flores, NTT) — live score, klasemen 4 pool otomatis, starting line-up, dan peringkat Pemain Terbaik (MVP) dengan regulasi THB Best of 5.",
        "Tentang Maha Putra Ende",
        "Maha Putra Ende adalah klub bola voli asal Kabupaten Ende, Pulau Flores, Nusa Tenggara Timur (NTT) yang aktif berkompetisi di turnamen lokal, regional Flores, hingga tingkat nasional. Dipercaya melalui rekomendasi resmi Pengprov PBVSI NTT, Maha Putra Ende pernah mewakili provinsi pada Kejuaraan Nasional (Kejurnas) Antar Klub / Livoli Divisi 1 Putra di GOR Poltekpar, Lombok Tengah, NTB. Klub ini berkomitmen pada pembinaan atlet muda Ende, sportivitas, dan transparansi statistik pertandingan secara real-time.",
        "Venue Voli Indoor Kabupaten Ende",
        "Kabupaten Ende, Flores, Nusa Tenggara Timur (NTT)",
        "https://maps.google.com/maps?q=Ende%2C%20Flores%2C%20Nusa%20Tenggara%20Timur&t=&z=13&ie=UTF8&iwloc=&output=embed",
        "Manajemen Maha Putra Ende",
        "Diisi via CMS Admin",
        "panitia@mahaputraende.id",
        "Mahaputra Ende Cup · Penyisihan 4 Pool sedang berlangsung! Cek live score & klasemen terbaru secara real-time.",
        JSON.stringify([
          { name: "Sponsor Utama", tier: "Utama (Edit CMS)" },
          { name: "Mitra Lokal Ende", tier: "Resmi (Edit CMS)" },
          { name: "Partner Apparel", tier: "Apparel (Edit CMS)" },
          { name: "Partner Medis", tier: "Medis (Edit CMS)" },
        ]),
        JSON.stringify([
          { title: "Wakil NTT di Livoli Divisi 1", caption: "Maha Putra Ende mendapat rekomendasi Pengprov PBVSI NTT tampil di Kejurnas Antar Klub / Livoli Divisi 1 Putra (GOR Poltekpar, Lombok Tengah)" },
          { title: "Pembinaan Atlet Muda Ende", caption: "Aktif mengikuti berbagai turnamen bola voli antar klub di Kabupaten Ende dan wilayah Flores" },
          { title: "Kompetisi Terbuka & Transparan", caption: "Seluruh skor set, starting line-up, dan klasemen tercatat real-time dari meja wasit" },
        ]),
      ]
    );

    // 3. Tournament
    const tRes = await pool.query(
      `INSERT INTO tournaments (name, season, status, thb_pdf_url, roster_locked)
       VALUES ($1, $2, 'active', $3, FALSE) RETURNING id`,
      ["Mahaputra Ende Cup Voli Indoor", "2026", "https://example.com/THB-Voli-Indoor-Revisi.pdf"]
    );
    const tournamentId = tRes.rows[0].id as string;

    // 4. Pools, Teams & Players
    const poolIds: Record<string, string> = {};
    const teamIdsByPool: Record<string, string[]> = {};
    const playersByTeam: Record<string, string[]> = {};

    const poolNames = Object.keys(POOL_TEAMS);
    for (let pi = 0; pi < poolNames.length; pi += 1) {
      const pName = poolNames[pi];
      const pRes = await pool.query(
        `INSERT INTO pools (tournament_id, name, sort_order) VALUES ($1, $2, $3) RETURNING id`,
        [tournamentId, pName, pi + 1]
      );
      poolIds[pName] = pRes.rows[0].id;
      teamIdsByPool[pName] = [];

      for (let ti = 0; ti < POOL_TEAMS[pName].length; ti += 1) {
        const spec = POOL_TEAMS[pName][ti];
        const managerForTeam = pName === "Pool A" && ti === 0 ? mgrId : null;
        const tmRes = await pool.query(
          `INSERT INTO teams (tournament_id, pool_id, manager_user_id, name, short_name, contact_phone, status)
           VALUES ($1, $2, $3, $4, $5, '0812-0000-0000', 'verified') RETURNING id`,
          [tournamentId, poolIds[pName], managerForTeam, spec.name, spec.short]
        );
        const teamId = tmRes.rows[0].id as string;
        teamIdsByPool[pName].push(teamId);
        playersByTeam[teamId] = [];

        for (let ki = 0; ki < spec.players.length; ki += 1) {
          const plRes = await pool.query(
            `INSERT INTO players (team_id, full_name, jersey_number, position, is_captain)
             VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [teamId, spec.players[ki], ki + 1, POSITIONS[ki % POSITIONS.length], ki === 0]
          );
          playersByTeam[teamId].push(plRes.rows[0].id as string);
        }
      }
    }

    // 5. Generate round-robin matches (6 per pool = 24 matches)
    const now = Date.now();
    let globalIdx = 0;
    for (const pName of poolNames) {
      const pairs = generateRoundRobinPairs(teamIdsByPool[pName]);
      for (let mi = 0; mi < pairs.length; mi += 1) {
        const [homeId, awayId] = pairs[mi];
        const refId = globalIdx % 2 === 0 ? ref1Id : ref2Id;
        const court = globalIdx % 2 === 0 ? "Lapangan 1" : "Lapangan 2";
        const scheduledAt = new Date(now + (globalIdx - 8) * 90 * 60 * 1000).toISOString();

        const isFinishedSample = mi < 2;
        const isLiveSample = pName === "Pool A" && mi === 2;

        let status: "scheduled" | "live" | "finished" = "scheduled";
        let homeSets = 0;
        let awaySets = 0;
        let potmPlayerId: string | null = null;

        if (isFinishedSample) {
          status = "finished";
          homeSets = 3;
          awaySets = mi === 0 ? 1 : 2;
          potmPlayerId = playersByTeam[homeId][0];
        } else if (isLiveSample) {
          status = "live";
          homeSets = 1;
          awaySets = 1;
        }

        const mRes = await pool.query(
          `INSERT INTO matches (tournament_id, pool_id, phase, match_label, home_team_id, away_team_id, referee_user_id, court, scheduled_at, status, home_sets, away_sets, potm_player_id, lineup_locked_home, lineup_locked_away)
           VALUES ($1, $2, 'pool', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13) RETURNING id`,
          [
            tournamentId,
            poolIds[pName],
            `${pName} · Laga ${mi + 1}`,
            homeId,
            awayId,
            refId,
            court,
            scheduledAt,
            status,
            homeSets,
            awaySets,
            potmPlayerId,
            isFinishedSample || isLiveSample,
          ]
        );
        const matchId = mRes.rows[0].id as string;

        // Pre-seed lineups for finished/live matches (and first scheduled match of Pool A)
        if (isFinishedSample || isLiveSample || (pName === "Pool A" && mi === 3)) {
          for (const teamId of [homeId, awayId]) {
            const pIds = playersByTeam[teamId];
            for (let si = 0; si < 6; si += 1) {
              await pool.query(
                `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
                 VALUES ($1, $2, $3, 'starter', TRUE)`,
                [matchId, teamId, pIds[si]]
              );
            }
            await pool.query(
              `INSERT INTO match_lineups (match_id, team_id, player_id, role_in_match, is_on_court)
               VALUES ($1, $2, $3, 'libero', TRUE)`,
              [matchId, teamId, pIds[6]]
            );
          }
        }

        // Seed sets & point events
        if (isFinishedSample) {
          const setScores =
            mi === 0
              ? [
                  [25, 21, homeId],
                  [22, 25, awayId],
                  [25, 19, homeId],
                  [25, 17, homeId],
                ]
              : [
                  [25, 23, homeId],
                  [21, 25, awayId],
                  [25, 20, homeId],
                  [23, 25, awayId],
                  [15, 11, homeId],
                ];
          for (let sIdx = 0; sIdx < setScores.length; sIdx += 1) {
            const [hp, ap, winner] = setScores[sIdx] as [number, number, string];
            await pool.query(
              `INSERT INTO match_sets (match_id, set_number, home_points, away_points, winner_team_id)
               VALUES ($1, $2, $3, $4, $5)`,
              [matchId, sIdx + 1, hp, ap, winner]
            );
            const eventRows: Array<[string, number, string, string | null, string, string]> = [];
            for (let p = 0; p < hp; p += 1) {
              const scorer = p % 5 === 4 ? null : playersByTeam[homeId][p % 6];
              eventRows.push([matchId, sIdx + 1, homeId, scorer, scorer ? "point" : "opponent_error", refId]);
            }
            for (let p = 0; p < ap; p += 1) {
              const scorer = p % 5 === 4 ? null : playersByTeam[awayId][p % 6];
              eventRows.push([matchId, sIdx + 1, awayId, scorer, scorer ? "point" : "opponent_error", refId]);
            }
            if (eventRows.length > 0) {
              const valuesSql = eventRows
                .map((_, i) => `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6})`)
                .join(", ");
              await pool.query(
                `INSERT INTO point_events (match_id, set_number, scoring_team_id, player_id, event_type, created_by)
                 VALUES ${valuesSql}`,
                eventRows.flat()
              );
            }
          }
        } else if (isLiveSample) {
          const liveSets: Array<[number, number, string | null]> = [
            [25, 20, homeId],
            [22, 25, awayId],
            [18, 16, null],
          ];
          for (let sIdx = 0; sIdx < liveSets.length; sIdx += 1) {
            const [hp, ap, winner] = liveSets[sIdx];
            await pool.query(
              `INSERT INTO match_sets (match_id, set_number, home_points, away_points, winner_team_id)
               VALUES ($1, $2, $3, $4, $5)`,
              [matchId, sIdx + 1, hp, ap, winner]
            );
            const eventRows: Array<[string, number, string, string | null, string, string]> = [];
            for (let p = 0; p < hp; p += 1) {
              const scorer = p % 5 === 4 ? null : playersByTeam[homeId][p % 6];
              eventRows.push([matchId, sIdx + 1, homeId, scorer, scorer ? "point" : "opponent_error", refId]);
            }
            for (let p = 0; p < ap; p += 1) {
              const scorer = p % 5 === 4 ? null : playersByTeam[awayId][p % 6];
              eventRows.push([matchId, sIdx + 1, awayId, scorer, scorer ? "point" : "opponent_error", refId]);
            }
            if (eventRows.length > 0) {
              const valuesSql = eventRows
                .map((_, i) => `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6})`)
                .join(", ");
              await pool.query(
                `INSERT INTO point_events (match_id, set_number, scoring_team_id, player_id, event_type, created_by)
                 VALUES ${valuesSql}`,
                eventRows.flat()
              );
            }
          }
        }

        globalIdx += 1;
      }
    }

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, reason) VALUES ($1, 'seed', 'Initial demo tournament data created')`,
      [adminId]
    );

    await pool.query("COMMIT");
    console.log("Seed completed successfully!");
    console.log("Demo accounts:");
    console.log("  Admin   : admin@mahaputra.id / admin123");
    console.log("  Wasit 1 : wasit1@mahaputra.id / wasit123");
    console.log("  Wasit 2 : wasit2@mahaputra.id / wasit123");
    console.log("  Manajer : manajer@mahaputra.id / manajer123");
  } catch (err) {
    await pool.query("ROLLBACK");
    throw err;
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});
