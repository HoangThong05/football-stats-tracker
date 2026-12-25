/*
 * Ghi cong hinh anh "Stadium Elite" - nguon duy nhat cho muc "Ghi cong hinh anh" trong hop thoai Gioi thieu.
 * Chi duoc import tu AboutDialog (tai luoi) -> khong nam trong bundle chinh.
 * Moi file nguon: Wikimedia Commons, giay phep da kiem tra qua Commons API (xem CREDITS.md).
 * CC BY / CC BY-SA cho phep ghi cong "theo cach hop ly voi phuong tien": app ghi cong tai mot muc rieng, de tim
 * (chan trang -> Gioi thieu), khong ghi chu len anh. Khong file nao yeu cau ghi cong ngay tren anh.
 */
const BY_SA_4 = { license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' }
const BY_4 = { license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' }
const BY_2 = { license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' }
const BY_SA_2 = { license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/' }
const CC0 = { license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }
const C = 'https://commons.wikimedia.org/wiki/File:'

/**
 * usedIn: ma giai (PL, PD, BL1, SA, FL1, CL) 'bg' (nen trang) hoac 'landing' (trang gioi thieu). edit: khoa i18n mo ta chinh sua.
 * subject: khoa i18n + gia tri. Ten rieng (nguoi, CLB, san, giai) giu nguyen; chi phan mo ta / ten quoc gia (teamKey) duoc dich.
 */
export const IMAGE_CREDITS = [
  {
    // Nen trang tu 2026-12-25 (thay anh Parc des Princes): mo ta theo trang Commons, khong them du lieu tran dau
    subject: { key: 'system:credits.subject_event', values: { venue: 'Salt Lake Stadium (Vivekananda Yuba Bharati Krirangan)', event: '2021 Durand Cup Final', date: '03/10/2021' } },
    author: 'ArnabSaha',
    page: `${C}2021_Durand_Cup_Final-1.jpg`,
    usedIn: ['bg', 'landing'],
    edit: 'system:credits.edit_stadium_bg',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_match', values: { venue: 'Parc des Princes', home: 'Paris Saint-Germain', away: 'Manchester City', date: '22/01/2025' } },
    author: 'Like tears in rain',
    page: `${C}Paris_Saint-Germain_-_Manchester_City_FC,_22_January_2025_(210).jpg`,
    usedIn: ['PL', 'PD', 'BL1', 'SA', 'FL1', 'CL'],
    edit: 'system:credits.edit_stadium',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Bukayo Saka', team: 'Arsenal', date: '2025' } },
    author: 'Chensiyuan',
    page: `${C}1_bukayo_saka_arsenal_2025.jpg`,
    usedIn: ['PL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Lamine Yamal', teamKey: 'system:credits.country_spain', date: '2025' } },
    author: 'Biso',
    page: `${C}Lamine_Yamal_in_2025.jpg`,
    usedIn: ['PD'],
    edit: 'system:credits.edit_player',
    ...BY_4,
  },
  {
    subject: { key: 'system:credits.subject_player_vs', values: { name: 'Kylian Mbappé', team: 'Real Madrid', opponent: 'Málaga', date: '30/08/2026' } },
    author: 'Jester77aa08',
    page: `${C}Kylian_Mbapp%C3%A9_against_M%C3%A1laga,_match_valid_for_the_third_round_of_La_Liga_on_August_30,_2026.png`,
    usedIn: ['PD', 'CL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Jamal Musiala', teamKey: 'system:credits.country_germany', date: '25/06/2026' } },
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Jamal_Musiala_Ecuador_v_Germany_25_June_2026-174.jpg`,
    usedIn: ['BL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Harry Kane', team: 'FC Bayern München', date: '06/01/2025' } },
    author: 'Werner100359',
    page: `${C}FC_Red_Bull_Salzburg_gegen_Bayern_M%C3%BCnchen_(2025-01-06_Testspiel)_29.jpg`,
    usedIn: ['BL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Lautaro Martínez', teamKey: 'system:credits.country_argentina', date: '07/07/2026' } },
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Lautaro_Martinez_Argentina_v_Egypt_7_July_2026-275.jpg`,
    usedIn: ['SA'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player', values: { name: 'Ousmane Dembélé', teamKey: 'system:credits.country_france', date: '26/06/2026' } },
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Ousmane_Dembele_France_v_Norway_26_June_26-084.jpg`,
    usedIn: ['FL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_player_competition', values: { name: 'Erling Haaland', team: 'Manchester City', competition: 'UEFA Champions League', date: '04/10/2023' } },
    author: 'Steffen Prößdorf',
    page: `${C}2023-10-04_Fu%C3%9Fball,_M%C3%A4nner,_UEFA_Champions_League,_RB_Leipzig_-_Manchester_City_FC_1DX_2718.jpg`,
    usedIn: ['CL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_trophy', values: {} },
    author: 'Daniel',
    page: `${C}2010_-_UEFA_Champions_League_Trophy.jpg`,
    usedIn: ['CL', 'landing'],
    edit: 'system:credits.edit_trophy',
    ...BY_2,
  },
  // Anh giai dau cua trang gioi thieu
  {
    subject: { key: 'system:credits.subject_venue', values: { venue: 'Anfield', date: '07/12/2013' } },
    author: 'Ruaraidh Gillies',
    page: `${C}Anfield,_7_December_2013.jpg`,
    usedIn: ['landing'],
    edit: 'system:credits.edit_landing',
    ...BY_SA_2,
  },
  {
    subject: { key: 'system:credits.subject_venue', values: { venue: 'Ramón Sánchez-Pizjuán', date: '25/10/2022' } },
    author: 'Niels98',
    page: `${C}2022-10-25_1_Estadio_Ram%C3%B3n_S%C3%A1nchez_Pizju%C3%A1n_(Sevilla_FC).jpg`,
    usedIn: ['landing'],
    edit: 'system:credits.edit_landing',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_venue', values: { venue: 'Allianz Arena', date: '22/11/2014' } },
    author: 'MrT HK',
    page: `${C}Allianz_Arena_(Bayern_Munich).jpg`,
    usedIn: ['landing'],
    edit: 'system:credits.edit_landing',
    ...BY_2,
  },
  {
    subject: { key: 'system:credits.subject_match', values: { venue: 'San Siro', home: 'Inter', away: 'Como', date: '23/12/2024' } },
    author: 'Fra Casa',
    page: `${C}Inter-Como_Serie_A_2024-2025.jpg`,
    usedIn: ['landing'],
    edit: 'system:credits.edit_landing',
    ...CC0,
  },
  {
    subject: { key: 'system:credits.subject_match', values: { venue: 'Parc des Princes', home: 'Paris Saint-Germain', away: 'Manchester City', date: '22/01/2025' } },
    author: 'Like tears in rain',
    page: `${C}Paris_Saint-Germain_-_Manchester_City_FC,_22_January_2025_(102).jpg`,
    usedIn: ['landing'],
    edit: 'system:credits.edit_landing',
    ...BY_SA_4,
  },
]
