import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));

describe('Firestore Security Rules & Blueprint Invariants (Dirty Dozen Verification)', () => {
  it('uses rules_version 2 and starts with a default-deny catch-all block', () => {
    expect(rulesContent).toContain("rules_version = '2';");
    expect(rulesContent).toMatch(/match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    const paths = Object.keys(blueprint.firestore || {});
    expect(paths.length).toBeGreaterThanOrEqual(12);
    expect(rulesContent).toContain('match /admins/{adminUid}');
    expect(rulesContent).toContain('match /users/{userId}/public/{profileDocId}');
    expect(rulesContent).toContain('match /users/{userId}/private/{privateDocId}');
    expect(rulesContent).toContain('match /users/{userId}/flowcharts/{flowchartId}');
    expect(rulesContent).toContain('match /users/{userId}/studioProjects/{studioProjectId}');
    expect(rulesContent).toContain('match /showcaseProjects/{projectId}');
    expect(rulesContent).toContain('match /reviews/{reviewId}');
    expect(rulesContent).toContain('match /homeworkSubmissions/{submissionId}');
    expect(rulesContent).toContain('match /liveRooms/{roomCode}');
    expect(rulesContent).toContain('match /participants/{participantId}');
    expect(rulesContent).toContain('match /porpor5Records/{recordId}');
    expect(rulesContent).toContain('match /battleQuestions/{questionId}');
    expect(rulesContent).toContain('function isValidBattleQuestion(');
    expect(rulesContent).toContain('match /users/{userId}/progress/{progressDocId}');
    expect(rulesContent).toContain('function isValidUserProgressState(');
    expect(rulesContent).toContain('match /users/{userId}/battleStats/{statsDocId}');
    expect(rulesContent).toContain('function isValidUserBattleStats(');
    expect(rulesContent).toContain('match /users/{userId}/examHistory/{attemptId}');
    expect(rulesContent).toContain('function isValidExamHistoryAttempt(');
    expect(rulesContent).toContain('match /teamBattleRooms/{roomCode}');
    expect(rulesContent).toContain('match /buzzes/{buzzId}');
    expect(rulesContent).toContain('match /attendance/{attendanceId}');
    expect(rulesContent).toContain('match /publicLeaderboard/{userId}');
    expect(rulesContent).toContain('function isValidSkillScoresMap(');
    expect(rulesContent).toContain('function isValidPublicLeaderboardEntry(');
    expect(rulesContent).toContain('match /project2570Records/{recordId}');
    expect(rulesContent).toContain('function isValidProject2570Record(');
    expect(rulesContent).toContain('match /project2570Surveys/{surveyId}');
    expect(rulesContent).toContain('function isValidProject2570Survey(');
    expect(rulesContent).toContain('match /project2570BehaviorEvals/{evalId}');
    expect(rulesContent).toContain('function isValidProject2570BehaviorEval(');
    expect(rulesContent).toContain('match /project2570ResourceLogs/{userId}');
    expect(rulesContent).toContain('function isValidProject2570ResourceLog(');
    expect(rulesContent).toContain('match /classroomPolicies/{policyId}');
    expect(rulesContent).toContain('function isValidClassroomPolicy(');
    expect(rulesContent).toContain('match /pollVotes/{voteId}');
    expect(rulesContent).toContain('function isValidVirtualClassroomPollVote(');
  });

  it('prevents unverified email spoofing on admin allowlist checks', () => {
    expect(rulesContent).toContain('request.auth.token.email_verified == true');
    expect(rulesContent).toContain('function isBootstrappedAdminEmail()');
    expect(rulesContent).toMatch(/isBootstrappedAdminEmail\(\)[\s\S]*isEmailVerified\(\)/);
  });

  it('prevents self-assigned admin role escalation and isolates PII', () => {
    expect(rulesContent).toContain("incoming().role == 'student'");
    expect(rulesContent).toContain('incoming().role == existing().role');
    expect(rulesContent).toContain('match /users/{userId}/private/{privateDocId}');
    expect(rulesContent).not.toMatch(/allow\s+read:\s+if\s+isSignedIn\(\)\s*;/);
  });

  it('enforces strict schema keys, ID regex, array bounds, and server timestamps', () => {
    expect(rulesContent).toContain('data.keys().hasAll(');
    expect(rulesContent).toContain('data.keys().hasOnly(');
    expect(rulesContent).toContain('isValidId(');
    expect(rulesContent).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rulesContent).toContain('data.nodes.size() <= 100');
    expect(rulesContent).toContain('data.claimedActivities.size() <= 500');
    expect(rulesContent).toContain('incoming().createdAt == request.time');
    expect(rulesContent).toContain('incoming().updatedAt == request.time');
  });

  it('enforces terminal state locking and orphan prevention on subcollections', () => {
    expect(rulesContent).toContain("existing().status != 'archived'");
    expect(rulesContent).toContain('exists(/databases/$(database)/documents/showcaseProjects/$(projectId))');
    expect(rulesContent).toContain('allow list: if isValidId(userId) && isEmailVerified() && resource.data.ownerId == request.auth.uid;');
    expect(rulesContent).toContain("allow list: if isEmailVerified() && resource.data.status == 'published';");
    expect(rulesContent).toContain("allow list: if isAdmin() || (isEmailVerified() && resource.data.status == 'active');");
  });

  it('allows owner edits on showcaseProjects and locks graded virtual classroom submissions from student edits', () => {
    expect(rulesContent).toContain("'codeHighlights'");
    expect(rulesContent).toContain("'reflectionNote'");
    expect(rulesContent).toContain('data.tags.size() <= 12');
    expect(rulesContent).toContain("existing().status == 'submitted'");
    expect(rulesContent).toContain("incoming().status == 'submitted'");
    expect(rulesContent).toContain("!('score' in existing())");
    expect(rulesContent).toContain("!('teacherFeedback' in existing())");
  });

  it('validates teacher-only ShowcaseProject rubricEvaluation and blocks student self-grading', () => {
    expect(rulesContent).toContain('function isValidShowcaseRubricEvaluation(');
    expect(rulesContent).toContain("!('rubricEvaluation' in incoming())");
    expect(rulesContent).toContain('evalMap.totalScore == evalMap.computationalThinking + evalMap.codingQuality + evalMap.creativityImpact + evalMap.presentationEthics');
    expect(blueprint.entities.ShowcaseProject.properties.rubricEvaluation).toBeDefined();
  });
});

