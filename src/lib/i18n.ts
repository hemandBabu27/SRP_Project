export type Language = 'en';
export const languageOptions = [{ value: 'en' as const, label: 'English' }];

const en = {
  flowLabel:"TRACE FLOW",
  networkLabel:"CONNECTED RESPONSE NETWORK",
  stakeholderFlow:"Information and coordination flow through TRACE, with appropriate verification by authorised responders.",
  about:"About TRACE",
  aboutIntro:"A community-powered platform that helps people report missing persons, share found-person information and connect the right stakeholders for safe reunification.",
  howItWorks:"How TRACE works",
  step1:"Report",
  step1d:"A member of the public submits a missing-person or found-person report with useful details and an authorised photograph.",
  step2:"Discover",
  step2d:"TRACE makes reports searchable and checks compatible missing and found reports for possible matches.",
  step3:"Connect",
  step3d:"When a possible match appears, the two reporters can use TRACE Connect for a private conversation.",
  step4:"Verify",
  step4d:"Relevant authorities and authorised responders review the information and coordinate safe next steps. A suggested match is never proof of identity.",
  stakeholders:"Who uses TRACE",
  laymen:"Public / Laypeople",
  laymenD:"Report a missing person, share information about someone found, and respond to possible leads.",
  police:"Police",
  policeD:"Review reports, verify identities, coordinate investigations and guide safe reunification.",
  oldage:"Old-age homes",
  oldageD:"Report residents who go missing and help verify or receive information about elderly people found.",
  children:"Children’s homes",
  childrenD:"Report missing children in their care and coordinate safeguarding and verified reunification.",
  railway:"Railway Police",
  railwayD:"Share and review cases involving people found or reported missing at railway stations and on trains.",
  ndrf:"NDRF",
  ndrfD:"Support coordinated search and rescue operations during disasters and emergencies, sharing relevant verified leads.",
  safetyNote:"Safety and privacy",
  safetyD:"TRACE supports coordination; it does not replace police, child-protection services, medical care or emergency response. Treat every possible match as an unverified lead and contact the appropriate authorities.",
  pinLocation:'Pin the exact location on the map', mapHelp:'Tap the map to place a marker. Drag it to adjust.', useLocation:'Use my current location', noPin:'No map pin selected yet. You can still enter the location above.',
  tagline:'Track, Report And Connect Everyone', home:'Home', reportMissing:'Report Missing', reportFound:'Report Found', dashboard:'Dashboard', login:'Login', join:'Join TRACE', logout:'Log out', language:'Language',
  searchCases:'Search Cases', searchPlaceholder:'Search by name, age, height, weight or approximate location', allCases:'All Cases', missing:'Missing', found:'Found', noCases:'No cases found', tryAnother:'Try another search or check back later.',
  communityBoard:'Community case board', privacySearch:'Search by name, age, height, weight or approximate location. Photos and personal contact details are not shared.', emergency:'For emergencies in India, call 112.', disclaimer:'TRACE is a community assistance platform, not an official police database. Always verify information with the relevant authorities.',
  missingTitle:'Report Missing Person', foundTitle:'Report Found Person', missingHelp:'Please provide accurate information to help the search.', foundHelp:'Submit details to help reunite them with their family.',
  fullName:'Full Name', fullNameUnknown:"Full Name (if known, otherwise 'Unknown')", age:'Approximate Age', height:'Approximate Height (cm)', weight:'Approximate Weight (kg)', dateMissing:'Last Seen Date (DD/MM/YYYY)', dateFound:'Date Found (DD/MM/YYYY)', locationMissing:'Last Seen Location', locationFound:'Location Found', description:'Description', missingDescription:'Description & Identifying Features', foundDescription:'Description, Condition & Current Location', photograph:'Photograph', recentPhoto:'Recent Photograph', foundPhoto:'Photograph of the found person', dateFormat:'Enter the date in DD/MM/YYYY format.', submitMissing:'Submit Missing Person Report', submitFound:'Submit Found Person Report', submitting:'Submitting report…', loginRequired:'You must be logged in to submit a report.', uploadLimit:'Photographs must be 10 MB or smaller.', faceConsent:'I am authorized to submit this image and consent to optional face-comparison processing to identify possible matches. Any result is only a lead for human review.', imageTypes:'JPEG, PNG or WebP. Maximum 10 MB.',
  welcome:'Welcome Back', loginHelp:'Log in to manage your cases.', email:'Email Address', password:'Password', loggingIn:'Logging in…', noAccount:"Don't have an account?", signUp:'Sign up', createAccount:'Create an Account', registerHelp:'Join us to help bring missing persons home safely.', signingUp:'Signing up…', alreadyAccount:'Already have an account?', 
  yourDashboard:'Your Dashboard', manageCases:'Manage your reported cases here.', myMissing:'My Missing Reports', myFound:'My Found Reports', loadingCases:'Loading your cases…', pleaseLoginDashboard:'Please log in to view your dashboard.', goLogin:'Go to Login', reportedMissing:'Reported Missing', reportedFound:'Reported Found', status:'Status', viewCase:'View Case', edit:'Edit', delete:'Delete', markResolved:'Mark as Resolved', possibleMatch:'Possible match', possibleMatches:'Possible matches', view:'View', chat:'Chat', noMissing:'You have not reported any missing persons.', noFound:'You have not reported any found persons.', deleteConfirm:'Delete this report permanently? This cannot be undone.', deleteFailed:'Could not delete report: ',
  traceConnect:'TRACE Connect', privateConversation:'Private conversation for a possible missing/found report match.', openingChat:'Opening secure chat…', noMessages:'No messages yet. You can start the conversation.', writeMessage:'Write a message…', sending:'Sending…', send:'Send', refreshing:'Refreshing…', refreshMessages:'Refresh messages', refreshFailed:'Could not refresh messages: ', chatLogin:'Please log in to use secure chat.', incompleteChat:'This chat link is incomplete.', chatUnavailable:'Unable to open chat.',
  approxLocation:"Approx. location", matchPercent:"Details match", ageLabel:'Age', heightLabel:'Height', weightLabel:'Weight', yearsOld:'years old', lastKnown:'Last Known Details', date:'Date', location:'Location', noImage:'No Image Available', resolved:'RESOLVED', activeSearch:'ACTIVE SEARCH', foundPerson:'FOUND PERSON', contactAuthorities:'If you have information, please contact local authorities immediately.',
  editReport:'Edit Report', updateReport:'Update the information in your report.', loadingReport:'Loading report…', saveChanges:'Save Changes', saving:'Saving…', cancel:'Cancel', validDate:'Enter a valid date in DD/MM/YYYY format.', sessionExpired:'Your session has expired. Please log in again.',
  reviewTitle:'Authorized Case Review', reviewHelp:'Compare one missing report with one found report using private, consented photographs and report details.', missingReport:'Missing-person report', foundReport:'Found-person report', selectMissing:'Select a missing report', selectFound:'Select a found report', compare:'Run hybrid comparison', comparing:'Comparing private images…', loadActive:'Loading active cases…', reviewPriority:'Review priority', faceSimilarity:'Face similarity', faceThreshold:'Face screening threshold', detailsPoints:'Details compatibility points', pendingReview:'This is a pending review lead; it does not confirm identity or replace an authorized human investigation.', signInReviewer:'Sign in with an authorized reviewer account.'
};
export const messages = { en };
export type MessageKey = keyof typeof en | 'useCurrentLocation' | 'chooseFile' | 'noFile' | 'locationUnsupported' | 'locationDenied' | 'mapLoadFailed' | 'loginToSubmit' | 'uploadFailed' | 'privateUploadFailed' | 'pinned';

const extraMessages = { en: { useCurrentLocation:'Use my current location', chooseFile:'Choose file', noFile:'No file chosen', locationUnsupported:'Location is not supported by this browser.', locationDenied:'Could not access your location. Allow location permission or select the map manually.', mapLoadFailed:'Map could not be loaded.', loginToSubmit:'You must be logged in to submit a report.', uploadFailed:'Failed to upload image: ', privateUploadFailed:'Private evidence upload failed: ', pinned:'Pinned' } };
export function translate(_language: Language, key: MessageKey): string {
  return extraMessages.en[key] ?? en[key as keyof typeof en] ?? key;
}
export function exactWordMatch(query: string, text: string): boolean {
  const normalize = (value: string) => value.normalize('NFC').toLocaleLowerCase().trim().replace(/\\s+/gu, ' ');
  const q = normalize(query);
  if (!q) return false;
  return normalize(text).split(/[\\s.,!?;:()[\\]{}"'“”‘’/\\-]+/u).filter(Boolean).includes(q);
}
