// Que assunto cada operação toca. O site usa isto para saber o que refrescar, sem carregar o motor.
// O teste do motor confirma que está igual às operações.
import type { OpName } from './index';
import type { Topic } from './types';

/** O que só a equipa usa, e o pouco que as pessoas usam para lhe falar: vive num ficheiro à parte. */
const ESCRITORIO = 'getWork getWorkItem openWork actWork handShift askHelp getMyHelp replyHelp getClusters getAnyWork getContent getContentMap getContentItem moderate putBack setWarning saveProof getProofs openContext tellOwner tendRoom checkFile getTagWatch setTag getMeasures liftMeasure getKids getCrew setStaff inviteStaff dropInvite answerInvite setCargo pauseStaff moveWork getCargos saveCargo dropCargo getDocs saveDoc actDoc readDoc getAudience getConfig getTrial probeServices getLogs runJobs getSpeed getWatch endOneSession askLoginAgain getCopies makeCopy checkCopy rehearseCopy askRestore answerRestore getLife getSocial getQuality getSample checkCase getTriage answerHint sumUp openCluster';
export const OFFICE = new Set(ESCRITORIO.split(' '));
const BY: Record<Topic, string> = {
  me: 'mark getMarks getReminders getMyChanges getMe updateProfile updateSettings askGuard getFamily setGuard askTime giveTime childFriend usage getUsage exportData deactivate setLegacy getLegacy askMemorial cancelMemorial contestMemorial getWeather',
  people: 'getKeptPeople unhidePerson getBirthdays getWall wish deleteWish getProfile getPeople suggestPeople hideSuggestion findContacts getLinks introduce setFriend follow removeFollower block setLink getBlocked getLists saveList deleteList sharePlace stopPlace setNote getMap getNear wave setTrip verify setRole getHighlight saveHighlight orderHighlights deleteHighlight getUs setTribute getStart settle getBonds',
  posts: 'getHidden getRelated copyPost checkSight unhideAll manyComments manySaves getFeed getPosts getShorts getPost getMany getEdits getWhy getSounds getPair getVoters getReposts getReactors publish editPost deletePost setPost repost react vote getComments comment editComment deleteComment setComment save getLostSaves dropLostSaves getBoxes saveBox deleteBox seen notInterested getTuning tune resetFeed answerCo answerTag untag getNotes addNote rateNote deleteNote getOpenNotes getExplore getOutside getTrends getDaily getThread getSound orderPosts tidyPosts getActivity getMemories hideMemory getTimeline clearActivity getTag followTag setInterests getReturn leaveTalk',
  reels: 'getReels getChain getChains addStory editStory setStoryAudience deleteStory viewStory reactStory answerSticker getStoryViews getStoryArchive',
  chats: 'answerJoin manyChats setChatList findMessage getCalls getChats getChannels getChat getMessages openChat createChat updateChat addToChat setChatPerson leaveChat setChat answerRequest eventChat sendMessage movePlace forward editMessage deleteMessage reactMessage setMessage openOnce markRead typing searchMessages getShared getStarred inviteLink joinInvite putKey saveChannel orderChannels readChannels deleteChannel startGame playGame planCall answerPlan cancelPlan getPlans readAll manyMessages getScheduled moveScheduled',
  groups: 'setMembers getGroupReports getGroups getGroup getGroupLog createGroup updateGroup deleteGroup seeGroup pickBadge joinGroup leaveGroup inviteToGroup getMembers setMember createCircle getChallenges saveChallenge endChallenge',
  albums: 'getAlbums getAlbum saveAlbum addToAlbum dropFromAlbum leaveAlbum deleteAlbum getCapsules saveCapsule addToCapsule leaveCapsule',
  events: 'setGuest checkIn getEvents getEvent saveEvent cancelEvent rsvp inviteToEvent voteDays pickDay bring addEventPhotos dropEventPhoto getEventSky',
  rooms: 'getLives planLive dropLive tuneRoom dropLine getRooms getReplays getRoom startRoom joinRoom leaveRoom declineCall signal setMyRoom setRoomRole sayInRoom heart closeRoom setTaping saveRecord deleteRecord makeCallLink getCallLinks dropCallLink getCallLink enterCallLink watchTogether queueTogether lockCallLink pinLine answerLine renameRoom reactRoom',
  mod: 'setAppeal addToAppeal setCase askReporter addToReport reviewCase restoreCase report getReports decide getMyCases appeal getAppeals answerAppeal getSuspects getFeedHealth getRetention liftSuspension getPanel getAccounts getAccount suspendAccount staffNote dropStaffNote endSessions getClubs freezeGroup getTeam getLog getSite setNotice setBrake getSystem purgePost getMemorials decideMemorial ' + ESCRITORIO,
  search: 'search getFound suggest ask assist',
  notices: 'deleteNotices snoozeNotice getNotices readNotices deleteNotice',
};
const topics = new Map(Object.entries(BY).flatMap(([t, l]) => l.split(' ').map((k) => [k, t as Topic])));
export const topicOf = (op: OpName | string): Topic => topics.get(op) ?? 'me';
