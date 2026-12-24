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
const C = 'https://commons.wikimedia.org/wiki/File:'

/** usedIn: ma giai (PL, PD, BL1, SA, FL1, CL) hoac 'bg' (nen trang). edit: khoa i18n mo ta chinh sua. */
export const IMAGE_CREDITS = [
  {
    subject: 'Parc des Princes — Paris Saint-Germain v Manchester City, 22/01/2025',
    author: 'Like tears in rain',
    page: `${C}Paris_Saint-Germain_-_Manchester_City_FC,_22_January_2025_(210).jpg`,
    usedIn: ['bg', 'PL', 'PD', 'BL1', 'SA', 'FL1', 'CL'],
    edit: 'system:credits.edit_stadium',
    ...BY_SA_4,
  },
  {
    subject: 'Bukayo Saka (Arsenal), 2025',
    author: 'Chensiyuan',
    page: `${C}1_bukayo_saka_arsenal_2025.jpg`,
    usedIn: ['PL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Lamine Yamal (Spain), 2025',
    author: 'Biso',
    page: `${C}Lamine_Yamal_in_2025.jpg`,
    usedIn: ['PD'],
    edit: 'system:credits.edit_player',
    ...BY_4,
  },
  {
    subject: 'Kylian Mbappé (Real Madrid) v Málaga, 30/08/2026',
    author: 'Jester77aa08',
    page: `${C}Kylian_Mbapp%C3%A9_against_M%C3%A1laga,_match_valid_for_the_third_round_of_La_Liga_on_August_30,_2026.png`,
    usedIn: ['PD', 'CL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Jamal Musiala (Germany), 25/06/2026',
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Jamal_Musiala_Ecuador_v_Germany_25_June_2026-174.jpg`,
    usedIn: ['BL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Harry Kane (FC Bayern München), 06/01/2025',
    author: 'Werner100359',
    page: `${C}FC_Red_Bull_Salzburg_gegen_Bayern_M%C3%BCnchen_(2025-01-06_Testspiel)_29.jpg`,
    usedIn: ['BL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Lautaro Martínez (Argentina), 07/07/2026',
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Lautaro_Martinez_Argentina_v_Egypt_7_July_2026-275.jpg`,
    usedIn: ['SA'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Ousmane Dembélé (France), 26/06/2026',
    author: 'Bryan Berlin / WikiPortraits',
    page: `${C}Ousmane_Dembele_France_v_Norway_26_June_26-084.jpg`,
    usedIn: ['FL1'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'Erling Haaland (Manchester City), UEFA Champions League 04/10/2023',
    author: 'Steffen Prößdorf',
    page: `${C}2023-10-04_Fu%C3%9Fball,_M%C3%A4nner,_UEFA_Champions_League,_RB_Leipzig_-_Manchester_City_FC_1DX_2718.jpg`,
    usedIn: ['CL'],
    edit: 'system:credits.edit_player',
    ...BY_SA_4,
  },
  {
    subject: 'UEFA Champions League trophy',
    author: 'Daniel',
    page: `${C}2010_-_UEFA_Champions_League_Trophy.jpg`,
    usedIn: ['CL'],
    edit: 'system:credits.edit_trophy',
    ...BY_2,
  },
]
