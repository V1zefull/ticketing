import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const repo = process.env.GITHUB_REPOSITORY;
const [owner, name] = repo.split('/');
const participants = { V1zefull: 'Molotooff', Molotooff: 'V1zefull' };
const moves = new Map();

function post(endpoint, data) {
  execFileSync('gh', ['api', 'repos/' + repo + '/' + endpoint, '--input', '-'],
    { input: JSON.stringify(data), stdio: ['pipe', 'ignore', 'inherit'] });
}

function syncPullRequest(number) {
  const query = `query($owner:String!, $name:String!, $number:Int!) {
    repository(owner:$owner, name:$name) {
      pullRequest(number:$number) {
        author { login } state isDraft headRefOid baseRefName url
        assignees(first:10) { nodes { login } }
        reviewRequests(first:20) { nodes { requestedReviewer { ... on User { login } } } }
        latestOpinionatedReviews(first:20) { nodes { author { login } state commit { oid } } }
        reviewThreads(first:100) { nodes { isResolved } pageInfo { hasNextPage } }
        closingIssuesReferences(first:20) { nodes { number repository { nameWithOwner } } }
      }
    }
  }`;
  const result = execFileSync('gh', ['api', 'graphql', '--input', '-'],
    { input: JSON.stringify({ query, variables: { owner, name, number } }) });
  const pr = JSON.parse(result).data.repository.pullRequest;
  const author = pr.author?.login;
  const reviewer = participants[author];
  if (pr.baseRefName !== 'main' || !reviewer) return;

  const review = pr.latestOpinionatedReviews.nodes.find(r => r.author?.login === reviewer);
  const requested = pr.reviewRequests.nodes.some(r => r.requestedReviewer?.login === reviewer);
  const changes = review?.state === 'CHANGES_REQUESTED' && !requested;
  const approved = review?.state === 'APPROVED' && review.commit?.oid === pr.headRefOid;
  if (pr.state === 'OPEN') {
    if (!pr.assignees.nodes.some(user => user.login === author)) {
      post('issues/' + number + '/assignees', { assignees: [author] });
    }
    if (!requested && !changes && !approved && !pr.isDraft) {
      post('pulls/' + number + '/requested_reviewers', { reviewers: [reviewer] });
    }
    const resolved = !pr.reviewThreads.pageInfo.hasNextPage &&
      pr.reviewThreads.nodes.every(thread => thread.isResolved);
    const ready = approved && !requested && resolved && !pr.isDraft;
    let description = 'Нужно одобрение последней версии от ' + reviewer;
    if (!resolved) description = 'Проверь открытые обсуждения и повтори проверку после их разрешения';
    if (pr.isDraft) description = 'Черновик PR';
    if (ready) description = 'Изменения одобрены, обсуждения завершены';
    post('statuses/' + pr.headRefOid, {
      context: 'Ticketing / Review', state: ready ? 'success' : 'failure',
      description, target_url: pr.url
    });
  }

  let status = 'Code Review';
  if (pr.isDraft || changes || pr.state === 'CLOSED') status = 'In Progress';
  if (pr.state === 'MERGED') status = 'Done';
  for (const issue of pr.closingIssuesReferences.nodes) {
    if (issue.repository.nameWithOwner === repo) moves.set(issue.number, status);
  }
}

if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
  const pulls = execFileSync('gh', ['api', 'repos/' + repo + '/pulls?base=main&per_page=100']);
  for (const pr of JSON.parse(pulls)) syncPullRequest(pr.number);
} else if (event.pull_request) {
  syncPullRequest(event.number ?? event.pull_request.number);
} else if (event.issue) {
  const states = { opened: 'Backlog', reopened: 'To Do', closed: 'Done' };
  moves.set(event.issue.number, states[event.action]);
} else if (event.ref_type === 'branch') {
  const match = /^(?:feature|fix|refactor|test|chore)\/(\d+)-/.exec(event.ref);
  if (match) moves.set(Number(match[1]), 'In Progress');
}

writeFileSync(process.env.RUNNER_TEMP + '/moves.json', JSON.stringify([...moves]));
