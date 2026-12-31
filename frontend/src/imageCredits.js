/*
 * Ghi cong hinh anh "Stadium Elite" - nguon duy nhat cho muc "Ghi cong hinh anh" trong hop thoai Gioi thieu.
 * Chi duoc import tu AboutDialog (tai luoi) -> khong nam trong bundle chinh.
 * File nguon: Wikimedia Commons, rieng cup La Liga va Serie A tu Flickr (xem CREDITS.md). Cup Serie A la CC BY-NC: chi dung phi thuong mai.
 * CC BY / CC BY-SA cho phep ghi cong "theo cach hop ly voi phuong tien": app ghi cong tai mot muc rieng, de tim
 * (chan trang -> Gioi thieu), khong ghi chu len anh. Khong file nao yeu cau ghi cong ngay tren anh.
 */
const BY_SA_4 = { license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' }
const BY_2 = { license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' }
const BY_SA_2 = { license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/' }
const BY_NC_2 = { license: 'CC BY-NC 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc/2.0/' }
const CC0 = { license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }
const C = 'https://commons.wikimedia.org/wiki/File:'

/**
 * usedIn: 'bg' (nen trang), 'landing' (trang gioi thieu) hoac 'hero' (cup nho sau ten giai o dau bang xep hang). edit: khoa i18n mo ta chinh sua.
 * subject: khoa i18n + gia tri. Ten rieng (san, CLB, giai) giu nguyen.
 * Anh sau giai o khoi tom tat (stadiumArt.js) la anh AI, KHONG nam o day: xem system:credits.ai_league, info:credits.unresolved_t6.
 * Cup Ligue 1 la anh chinh thuc cua ligue1.com, KHONG co giay phep tu do -> khong nam o day: xem system:credits.trophy_fl1, info:credits.unresolved_t7.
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
    subject: { key: 'system:credits.subject_trophy', values: {} },
    author: 'Daniel',
    page: `${C}2010_-_UEFA_Champions_League_Trophy.jpg`,
    usedIn: ['landing', 'hero'],
    edit: 'system:credits.edit_trophy',
    ...BY_2,
  },
  {
    subject: { key: 'system:credits.subject_trophy_pl', values: {} },
    author: 'Espandero',
    page: `${C}Troph%C3%A9e_Premier_League_13-14.jpg`,
    usedIn: ['hero'],
    edit: 'system:credits.edit_trophy_pl',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_trophy_pd', values: {} },
    author: 'David Jones',
    page: 'https://www.flickr.com/photos/45457437@N00/20251522109',
    usedIn: ['hero'],
    edit: 'system:credits.edit_trophy_hero',
    ...BY_2,
  },
  {
    subject: { key: 'system:credits.subject_trophy_bl1', values: {} },
    author: 'Pangalau',
    page: `${C}Trophy_of_Fu%C3%9Fball-Bundesliga_in_Singapore,_2023.jpg`,
    usedIn: ['hero'],
    edit: 'system:credits.edit_trophy_hero',
    ...BY_SA_4,
  },
  {
    subject: { key: 'system:credits.subject_trophy_sa', values: {} },
    author: 'pablocanateam',
    page: 'https://www.flickr.com/photos/25896590@N04/9501330189',
    usedIn: ['hero'],
    edit: 'system:credits.edit_trophy_hero',
    ...BY_NC_2,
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
