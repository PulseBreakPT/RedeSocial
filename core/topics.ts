// Que assunto cada operação toca. O site usa isto para saber o que refrescar, sem carregar o motor.
// O teste do motor confirma que está igual às operações.
import type { OpName } from './index';
import type { Topic } from './types';

const BY: Record<Topic, string> = {
  // O fallback é 'me'; não é preciso enviar a lista dessas operações no arranque.
  me: '',
  people: 'getKeptPeople unhidePerson getBirthdays getWall wish deleteWish getProfile getPeople suggestPeople hideSuggestion findContacts getLinks introduce setFriend follow removeFollower block setLink getBlocked getLists saveList deleteList sharePlace stopPlace setNote getMap getNear wave setTrip verify setRole getHighlight saveHighlight orderHighlights deleteHighlight getUs setTribute getStart settle getBonds',
  posts: 'getHidden getRelated copyPost checkSight unhideAll manyComments manySaves getFeed getPosts getShorts getPost getMany getEdits getWhy getSounds getPair getVoters getReposts getReactors publish editPost deletePost setPost repost react vote getComments comment editComment deleteComment setComment save getLostSaves dropLostSaves getBoxes saveBox deleteBox seen notInterested getTuning tune resetFeed answerCo answerTag untag getNotes addNote rateNote deleteNote getOpenNotes getExplore getOutside getTrends getDaily getThread getSound orderPosts tidyPosts getActivity getMemories hideMemory getTimeline clearActivity getTag followTag setInterests getReturn leaveTalk',
  reels: 'getReels getChain getChains addStory editStory setStoryAudience deleteStory viewStory reactStory answerSticker getStoryViews getStoryArchive',
  chats: 'bindSecretAttachment answerJoin manyChats setChatList findMessage getCalls getChats getChannels getChat getMessages openChat createChat updateChat addToChat setChatPerson leaveChat setChat answerRequest eventChat sendMessage movePlace forward editMessage deleteMessage reactMessage setMessage openOnce markRead typing searchMessages getShared getStarred inviteLink joinInvite putKey saveChannel orderChannels readChannels deleteChannel startGame playGame planCall answerPlan cancelPlan getPlans readAll manyMessages getScheduled moveScheduled',
  groups: 'setMembers getGroupReports getGroups getGroup getGroupLog createGroup updateGroup deleteGroup seeGroup pickBadge agreeRules joinGroup leaveGroup inviteToGroup getMembers setMember createCircle getChallenges saveChallenge endChallenge',
  albums: 'getAlbums getAlbum saveAlbum addToAlbum dropFromAlbum leaveAlbum deleteAlbum getCapsules saveCapsule addToCapsule leaveCapsule',
  events: 'setGuest checkIn getEvents getEvent saveEvent cancelEvent rsvp inviteToEvent voteDays pickDay bring addEventPhotos dropEventPhoto getEventSky',
  rooms: 'getLives planLive dropLive tuneRoom dropLine getRooms getReplays getRoom startRoom joinRoom leaveRoom declineCall signal setMyRoom setRoomRole sayInRoom heart closeRoom setTaping saveRecord deleteRecord makeCallLink getCallLinks dropCallLink getCallLink enterCallLink watchTogether queueTogether lockCallLink pinLine answerLine renameRoom reactRoom',
  mod: 'getAdminConfig saveAdminConfig restoreAdminConfig exportAccountSummary getOpsBackups runOpsBackup getMyStaffInvites answerStaffInvite inviteStaff cancelStaffInvite createAccountCase warnAccount getAccountReviews getAccountSignals openAccountReview editAccountReview requestAccountReview getMyAccountReviews replyAccountReview getAdminTrends setAdminTrend restoreAdminTrend getOpsRecords createOpsRecord updateOpsRecord getOpsSignals exportOpsRecords requestCaseReview getStaffRoles saveStaffRole deleteStaffRole setStaffRoles getAdminRules proposeAdminRule decideAdminRule archiveAdminRule getModerationQuality setCase askReporter addToReport reviewCase restoreCase report getReports decide getMyCases appeal getAppeals answerAppeal getSuspects getFeedHealth getRetention liftSuspension getPanel getAccounts getAccount suspendAccount staffNote dropStaffNote endSessions getClubs freezeGroup getTeam getLog getSite setNotice setBrake getSystem purgePost getMemorials decideMemorial',
  search: 'search getFound suggest ask assist',
  notices: 'deleteNotices snoozeNotice getNoisy getNotices readNotices deleteNotice',
};
const topics = new Map(Object.entries(BY).flatMap(([t, l]) => l.split(' ').map((k) => [k, t as Topic])));
export const topicOf = (op: OpName | string): Topic => topics.get(op) ?? 'me';
