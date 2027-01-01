/*
 * Khung noi dung cua cac trang thong tin (LP-04): thu tu muc va khoa i18n. Chu nam trong locales/<lng>/info.json.
 * type: p | li | note | dl (term = ten rieng, termKey = khoa) | to (sang trang khac) | email | social | leagues | images.
 */
export const INFO_CONTENT = {
  'about': {
    lead: 'info:about.lead',
    sections: [
      { id: 'what', title: 'info:about.what_title', blocks: [
        { type: 'li', key: 'info:about.what_t1' },
        { type: 'li', key: 'info:about.what_t2' },
        { type: 'li', key: 'info:about.what_t3' },
        { type: 'li', key: 'info:about.what_t4' },
        { type: 'li', key: 'info:about.what_t5' },
      ] },
      { id: 'leagues', title: 'info:about.leagues_title', blocks: [
        { type: 'leagues' },
        { type: 'p', key: 'info:about.leagues_t2' },
      ] },
      { id: 'free', title: 'info:about.free_title', blocks: [
        { type: 'p', key: 'info:about.free_t1' },
        { type: 'p', key: 'info:about.free_t2' },
        { type: 'to', page: 'author' },
      ] },
    ],
  },
  'data-sources': {
    lead: 'info:data_sources.lead',
    sections: [
      { id: 'football', title: 'info:data_sources.football_title', blocks: [
        { type: 'dl', term: 'football-data.org', key: 'info:data_sources.football_t1' },
        { type: 'dl', term: 'API-Football', key: 'info:data_sources.football_t2' },
        { type: 'p', key: 'info:data_sources.football_t3' },
        { type: 'p', key: 'info:data_sources.football_t4' },
      ] },
      { id: 'photos', title: 'info:data_sources.photos_title', blocks: [
        { type: 'p', key: 'info:data_sources.photos_t1' },
        { type: 'dl', term: 'Wikimedia Commons', key: 'info:data_sources.photos_t2' },
        { type: 'dl', term: 'TheSportsDB, UEFA, OneFootball, Bundesliga, EA SPORTS FC, Premier League', key: 'info:data_sources.photos_t3' },
        { type: 'to', page: 'credits' },
      ] },
      { id: 'own', title: 'info:data_sources.own_title', blocks: [
        { type: 'li', key: 'info:data_sources.own_t1' },
        { type: 'li', key: 'info:data_sources.own_t2' },
      ] },
      { id: 'errors', title: 'info:data_sources.errors_title', blocks: [
        { type: 'p', key: 'info:data_sources.errors_t1' },
        { type: 'to', page: 'contact' },
      ] },
    ],
  },
  'credits': {
    lead: 'info:credits.lead',
    sections: [
      { id: 'verified', title: 'info:credits.verified_title', blocks: [
        { type: 'p', key: 'info:credits.verified_t1' },
        { type: 'images' },
      ] },
      { id: 'unresolved', title: 'info:credits.unresolved_title', blocks: [
        { type: 'note', key: 'info:credits.unresolved_t1' },
        { type: 'dl', term: 'Cristiano Ronaldo', key: 'info:credits.unresolved_t2' },
        { type: 'dl', term: 'Bukayo Saka, Lamine Yamal, Harry Kane, Lautaro Martínez, Ousmane Dembélé, Kylian Mbappé', key: 'info:credits.unresolved_t6' },
        { type: 'dl', term: 'ligue1.com', key: 'info:credits.unresolved_t7' },
        { type: 'dl', term: 'ronaldo.glb · siuuu.mp3', key: 'info:credits.unresolved_t3' },
        { type: 'dl', term: 'TheSportsDB, UEFA, OneFootball, Bundesliga, EA SPORTS FC, Premier League', key: 'info:credits.unresolved_t4' },
        { type: 'p', key: 'system:credits.ai_stadium' },
        { type: 'p', key: 'info:credits.unresolved_t5' },
      ] },
      { id: 'portraits', title: 'info:credits.portraits_title', blocks: [
        { type: 'p', key: 'info:credits.portraits_t1' },
      ] },
      { id: 'software', title: 'info:credits.software_title', blocks: [
        { type: 'dl', term: 'React, i18next, react-i18next, Bootstrap, three.js', key: 'info:credits.software_t1' },
        { type: 'dl', term: 'Plus Jakarta Sans', key: 'info:credits.software_t2' },
      ] },
      { id: 'report', title: 'info:credits.report_title', blocks: [
        { type: 'p', key: 'info:credits.report_t1' },
        { type: 'email' },
      ] },
    ],
  },
  'contact': {
    lead: 'info:contact.lead',
    sections: [
      { id: 'support', title: 'info:contact.support_title', blocks: [
        { type: 'email' },
        { type: 'p', key: 'info:contact.support_t2' },
      ] },
      { id: 'include', title: 'info:contact.include_title', blocks: [
        { type: 'dl', termKey: 'info:contact.include_term1', key: 'info:contact.include_t1' },
        { type: 'dl', termKey: 'info:contact.include_term2', key: 'info:contact.include_t2' },
        { type: 'dl', termKey: 'info:contact.include_term3', key: 'info:contact.include_t3' },
        { type: 'note', key: 'info:contact.include_t4' },
      ] },
      { id: 'report', title: 'info:contact.report_title', blocks: [
        { type: 'p', key: 'info:contact.report_t1' },
        { type: 'to', page: 'guidelines' },
      ] },
      { id: 'social', title: 'info:contact.social_title', blocks: [
        { type: 'social' },
        { type: 'to', page: 'author' },
      ] },
    ],
  },
  'terms': {
    lead: 'info:terms.lead',
    sections: [
      { id: 'service', title: 'info:terms.service_title', blocks: [
        { type: 'p', key: 'info:terms.service_t1' },
      ] },
      { id: 'age', title: 'info:terms.age_title', blocks: [
        { type: 'p', key: 'info:terms.age_t1' },
      ] },
      { id: 'account', title: 'info:terms.account_title', blocks: [
        { type: 'li', key: 'info:terms.account_t1' },
        { type: 'li', key: 'info:terms.account_t2' },
        { type: 'li', key: 'info:terms.account_t3' },
        { type: 'li', key: 'info:terms.account_t4' },
        { type: 'li', key: 'info:terms.account_t5' },
        { type: 'to', page: 'privacy' },
      ] },
      { id: 'predictions', title: 'info:terms.predictions_title', blocks: [
        { type: 'p', key: 'info:terms.predictions_t1' },
        { type: 'li', key: 'info:terms.predictions_t2' },
        { type: 'li', key: 'info:terms.predictions_t3' },
        { type: 'li', key: 'info:terms.predictions_t4' },
        { type: 'li', key: 'info:terms.predictions_t5' },
        { type: 'li', key: 'info:terms.predictions_t6' },
      ] },
      { id: 'content', title: 'info:terms.content_title', blocks: [
        { type: 'p', key: 'info:terms.content_t1' },
        { type: 'to', page: 'guidelines' },
      ] },
      { id: 'use', title: 'info:terms.use_title', blocks: [
        { type: 'li', key: 'info:terms.use_t1' },
        { type: 'li', key: 'info:terms.use_t2' },
        { type: 'li', key: 'info:terms.use_t3' },
      ] },
      { id: 'availability', title: 'info:terms.availability_title', blocks: [
        { type: 'p', key: 'info:terms.availability_t1' },
        { type: 'p', key: 'info:terms.availability_t2' },
        { type: 'p', key: 'info:terms.availability_t3' },
      ] },
      { id: 'affiliation', title: 'info:terms.affiliation_title', blocks: [
        { type: 'p', key: 'info:terms.affiliation_t1' },
        { type: 'to', page: 'disclaimer' },
      ] },
      { id: 'law', title: 'info:terms.law_title', blocks: [
        { type: 'p', key: 'info:terms.law_t1' },
        { type: 'li', key: 'info:terms.law_t2' },
        { type: 'li', key: 'info:terms.law_t3' },
        { type: 'li', key: 'info:terms.law_t4' },
        { type: 'email' },
      ] },
      { id: 'changes', title: 'info:terms.changes_title', blocks: [
        { type: 'p', key: 'info:terms.changes_t1' },
        { type: 'note', key: 'info:terms.changes_t2' },
      ] },
      { id: 'open', title: 'info:terms.open_title', blocks: [
        { type: 'note', key: 'info:terms.open_t1' },
      ] },
    ],
  },
  'privacy': {
    lead: 'info:privacy.lead',
    sections: [
      { id: 'who', title: 'info:privacy.who_title', blocks: [
        { type: 'p', key: 'info:privacy.who_t1' },
        { type: 'email' },
      ] },
      { id: 'account', title: 'info:privacy.account_title', blocks: [
        { type: 'li', key: 'info:privacy.account_t1' },
        { type: 'li', key: 'info:privacy.account_t2' },
        { type: 'li', key: 'info:privacy.account_t3' },
        { type: 'li', key: 'info:privacy.account_t4' },
        { type: 'li', key: 'info:privacy.account_t5' },
        { type: 'li', key: 'info:privacy.account_t6' },
        { type: 'p', key: 'info:privacy.account_t7' },
      ] },
      { id: 'purpose', title: 'info:privacy.purpose_title', blocks: [
        { type: 'li', key: 'info:privacy.purpose_t1' },
        { type: 'li', key: 'info:privacy.purpose_t2' },
        { type: 'li', key: 'info:privacy.purpose_t3' },
        { type: 'p', key: 'info:privacy.purpose_t4' },
      ] },
      { id: 'activity', title: 'info:privacy.activity_title', blocks: [
        { type: 'li', key: 'info:privacy.activity_t1' },
        { type: 'li', key: 'info:privacy.activity_t2' },
        { type: 'li', key: 'info:privacy.activity_t3' },
        { type: 'li', key: 'info:privacy.activity_t4' },
        { type: 'li', key: 'info:privacy.activity_t5' },
        { type: 'li', key: 'info:privacy.activity_t6' },
        { type: 'note', key: 'info:privacy.activity_t7' },
      ] },
      { id: 'visible', title: 'info:privacy.visible_title', blocks: [
        { type: 'p', key: 'info:privacy.visible_t1' },
        { type: 'li', key: 'info:privacy.visible_t2' },
        { type: 'li', key: 'info:privacy.visible_t3' },
        { type: 'li', key: 'info:privacy.visible_t4' },
        { type: 'li', key: 'info:privacy.visible_t5' },
        { type: 'li', key: 'info:privacy.visible_t6' },
      ] },
      { id: 'storage', title: 'info:privacy.storage_title', blocks: [
        { type: 'p', key: 'info:privacy.storage_t1' },
        { type: 'li', key: 'info:privacy.storage_t2' },
        { type: 'li', key: 'info:privacy.storage_t3' },
        { type: 'li', key: 'info:privacy.storage_t4' },
        { type: 'li', key: 'info:privacy.storage_t5' },
        { type: 'p', key: 'info:privacy.storage_t6' },
      ] },
      { id: 'push', title: 'info:privacy.push_title', blocks: [
        { type: 'p', key: 'info:privacy.push_t1' },
        { type: 'p', key: 'info:privacy.push_t2' },
      ] },
      { id: 'services', title: 'info:privacy.services_title', blocks: [
        { type: 'p', key: 'info:privacy.services_t1' },
        { type: 'dl', term: 'Neon', key: 'info:privacy.services_t2' },
        { type: 'dl', term: 'Render', key: 'info:privacy.services_t3' },
        { type: 'dl', term: 'Vercel', key: 'info:privacy.services_t4' },
        { type: 'dl', term: 'Brevo', key: 'info:privacy.services_t5' },
        { type: 'dl', term: 'Cloudinary', key: 'info:privacy.services_t6' },
        { type: 'dl', term: 'Google', key: 'info:privacy.services_t7' },
        { type: 'dl', term: 'GIPHY', key: 'info:privacy.services_t8' },
        { type: 'dl', termKey: 'info:privacy.services_term9', key: 'info:privacy.services_t9' },
        { type: 'dl', term: 'football-data.org · Wikimedia · TheSportsDB · UEFA · OneFootball · Bundesliga · EA SPORTS FC · Premier League', key: 'info:privacy.services_t10' },
        { type: 'p', key: 'info:privacy.services_t11' },
        { type: 'p', key: 'info:privacy.services_t12' },
      ] },
      { id: 'technical', title: 'info:privacy.technical_title', blocks: [
        { type: 'p', key: 'info:privacy.technical_t1' },
        { type: 'p', key: 'info:privacy.technical_t2' },
      ] },
      { id: 'rights', title: 'info:privacy.rights_title', blocks: [
        { type: 'p', key: 'info:privacy.rights_t1' },
        { type: 'email' },
        { type: 'li', key: 'info:privacy.rights_t3' },
        { type: 'li', key: 'info:privacy.rights_t4' },
        { type: 'li', key: 'info:privacy.rights_t5' },
        { type: 'li', key: 'info:privacy.rights_t6' },
        { type: 'note', key: 'info:privacy.rights_t7' },
        { type: 'p', key: 'info:privacy.rights_t8' },
        { type: 'p', key: 'info:privacy.rights_t9' },
      ] },
      { id: 'delete', title: 'info:privacy.delete_title', blocks: [
        { type: 'dl', termKey: 'info:privacy.delete_term1', key: 'info:privacy.delete_t1' },
        { type: 'dl', termKey: 'info:privacy.delete_term2', key: 'info:privacy.delete_t2' },
        { type: 'dl', termKey: 'info:privacy.delete_term3', key: 'info:privacy.delete_t3' },
        { type: 'dl', termKey: 'info:privacy.delete_term4', key: 'info:privacy.delete_t4' },
        { type: 'note', key: 'info:privacy.delete_t5' },
        { type: 'dl', termKey: 'info:privacy.delete_term6', key: 'info:privacy.delete_t6' },
        { type: 'dl', termKey: 'info:privacy.delete_term7', key: 'info:privacy.delete_t7' },
        { type: 'dl', termKey: 'info:privacy.delete_term8', key: 'info:privacy.delete_t8' },
        { type: 'p', key: 'info:privacy.delete_t9' },
      ] },
      { id: 'retention', title: 'info:privacy.retention_title', blocks: [
        { type: 'p', key: 'info:privacy.retention_t1' },
        { type: 'p', key: 'info:privacy.retention_t2' },
        { type: 'p', key: 'info:privacy.retention_t3' },
        { type: 'p', key: 'info:privacy.retention_t4' },
      ] },
      { id: 'targets', title: 'info:privacy.targets_title', blocks: [
        { type: 'note', key: 'info:privacy.targets_t1' },
        { type: 'dl', termKey: 'info:privacy.targets_term2', key: 'info:privacy.targets_t2' },
        { type: 'dl', termKey: 'info:privacy.targets_term3', key: 'info:privacy.targets_t3' },
        { type: 'dl', termKey: 'info:privacy.targets_term4', key: 'info:privacy.targets_t4' },
        { type: 'dl', termKey: 'info:privacy.targets_term5', key: 'info:privacy.targets_t5' },
        { type: 'dl', termKey: 'info:privacy.targets_term6', key: 'info:privacy.targets_t6' },
        { type: 'dl', termKey: 'info:privacy.targets_term7', key: 'info:privacy.targets_t7' },
        { type: 'dl', termKey: 'info:privacy.targets_term8', key: 'info:privacy.targets_t8' },
        { type: 'dl', termKey: 'info:privacy.targets_term9', key: 'info:privacy.targets_t9' },
      ] },
      { id: 'age', title: 'info:privacy.age_title', blocks: [
        { type: 'p', key: 'info:privacy.age_t1' },
      ] },
      { id: 'changes', title: 'info:privacy.changes_title', blocks: [
        { type: 'p', key: 'info:privacy.changes_t1' },
        { type: 'note', key: 'info:privacy.changes_t2' },
      ] },
      { id: 'open', title: 'info:privacy.open_title', blocks: [
        { type: 'note', key: 'info:privacy.open_t1' },
      ] },
    ],
  },
  'guidelines': {
    lead: 'info:guidelines.lead',
    sections: [
      { id: 'who', title: 'info:guidelines.who_title', blocks: [
        { type: 'p', key: 'info:guidelines.who_t1' },
      ] },
      { id: 'do', title: 'info:guidelines.do_title', blocks: [
        { type: 'li', key: 'info:guidelines.do_t1' },
        { type: 'li', key: 'info:guidelines.do_t2' },
        { type: 'li', key: 'info:guidelines.do_t3' },
      ] },
      { id: 'dont', title: 'info:guidelines.dont_title', blocks: [
        { type: 'li', key: 'info:guidelines.dont_t1' },
        { type: 'li', key: 'info:guidelines.dont_t2' },
        { type: 'li', key: 'info:guidelines.dont_t3' },
        { type: 'li', key: 'info:guidelines.dont_t4' },
        { type: 'li', key: 'info:guidelines.dont_t5' },
        { type: 'li', key: 'info:guidelines.dont_t6' },
      ] },
      { id: 'report', title: 'info:guidelines.report_title', blocks: [
        { type: 'li', key: 'info:guidelines.report_t1' },
        { type: 'li', key: 'info:guidelines.report_t2' },
        { type: 'li', key: 'info:guidelines.report_t3' },
        { type: 'li', key: 'info:guidelines.report_t4' },
        { type: 'p', key: 'info:guidelines.report_t5' },
        { type: 'email' },
      ] },
      { id: 'safe', title: 'info:guidelines.safe_title', blocks: [
        { type: 'li', key: 'info:guidelines.safe_t1' },
        { type: 'li', key: 'info:guidelines.safe_t2' },
        { type: 'li', key: 'info:guidelines.safe_t3' },
        { type: 'li', key: 'info:guidelines.safe_t4' },
        { type: 'li', key: 'info:guidelines.safe_t5' },
        { type: 'li', key: 'info:guidelines.safe_t6' },
        { type: 'note', key: 'info:guidelines.safe_t7' },
      ] },
      { id: 'remember', title: 'info:guidelines.remember_title', blocks: [
        { type: 'li', key: 'info:guidelines.remember_t1' },
        { type: 'li', key: 'info:guidelines.remember_t2' },
        { type: 'li', key: 'info:guidelines.remember_t3' },
        { type: 'to', page: 'privacy' },
      ] },
    ],
  },
  'disclaimer': {
    lead: 'info:disclaimer.lead',
    sections: [
      { id: 'fun', title: 'info:disclaimer.fun_title', blocks: [
        { type: 'p', key: 'info:disclaimer.fun_t1' },
      ] },
      { id: 'affiliation', title: 'info:disclaimer.affiliation_title', blocks: [
        { type: 'p', key: 'info:disclaimer.affiliation_t1' },
        { type: 'p', key: 'info:disclaimer.affiliation_t2' },
      ] },
      { id: 'data', title: 'info:disclaimer.data_title', blocks: [
        { type: 'p', key: 'info:disclaimer.data_t1' },
        { type: 'to', page: 'data-sources' },
      ] },
      { id: 'images', title: 'info:disclaimer.images_title', blocks: [
        { type: 'p', key: 'info:disclaimer.images_t1' },
        { type: 'to', page: 'credits' },
      ] },
      { id: 'users', title: 'info:disclaimer.users_title', blocks: [
        { type: 'p', key: 'info:disclaimer.users_t1' },
      ] },
    ],
  },
}
