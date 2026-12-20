import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const setup = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch';
const moves = new Map(JSON.parse(readFileSync(process.env.RUNNER_TEMP + '/moves.json', 'utf8')));
if (!setup && !moves.size) process.exit(0);
if (!process.env.GH_TOKEN) {
  if (setup) throw Error('Владелец должен добавить секрет TICKETING_PROJECT_TOKEN.');
  console.log('::notice::Для доски нужен секрет TICKETING_PROJECT_TOKEN. См. CONTRIBUTING.md.');
  process.exit(0);
}

function graphql(query, variables = {}) {
  const result = execFileSync('gh', ['api', 'graphql', '--input', '-'],
    { input: JSON.stringify({ query, variables }) });
  return JSON.parse(result).data;
}

const { repository, viewer } = graphql(`{
  viewer { login id }
  repository(owner:"V1zefull", name:"ticketing") {
    id projectsV2(first:100) { nodes { id title public owner { ... on User { login } } } }
  }
}`);
if (viewer.login !== 'V1zefull') throw Error('Нужен доступ владельца V1zefull.');
const matches = repository.projectsV2.nodes.filter(p =>
  p.title === 'Ticketing' && p.owner.login === viewer.login);
if (matches.length > 1 || matches[0]?.public) throw Error('Проверь приватность и имя доски Ticketing.');
let projectId = matches[0]?.id;
if (!projectId) {
  if (!setup) throw Error('Запусти Actions → Ticketing → Run workflow для main.');
  const result = graphql(`mutation($owner:ID!, $repo:ID!) {
    createProjectV2(input:{ownerId:$owner, repositoryId:$repo, title:"Ticketing"}) {
      projectV2 { id }
    }
  }`, { owner: viewer.id, repo: repository.id });
  projectId = result.createProjectV2.projectV2.id;
}

const { node: project } = graphql(`query($id:ID!) {
  node(id:$id) { ... on ProjectV2 {
    url public views(first:50) { nodes { layout } }
    field(name:"Status") { ... on ProjectV2SingleSelectField {
      id options { id name description color }
    } }
  } }
}`, { id: projectId });
if (project.public || !project.field) throw Error('Требуется приватная доска с полем Status.');
const fieldId = project.field.id;
let options = project.field.options;

if (setup) {
  const stages = { Backlog:'GRAY', 'To Do':'BLUE', 'In Progress':'YELLOW', 'Code Review':'PURPLE', Done:'GREEN' };
  const key = name => name.toLowerCase().replaceAll(' ', '');
  const desired = Object.entries(stages).map(([name, color]) => {
    const current = options.find(option => key(option.name) === key(name));
    return { name, color, description: current?.description || name, id: current?.id };
  });
  const extras = options.filter(option => !desired.some(stage => stage.id === option.id))
    .map(option => ({ ...option, description: option.description || option.name }));
  if (desired.some(stage => !options.some(option => option.name === stage.name))) {
    const result = graphql(`mutation($input:UpdateProjectV2FieldInput!) {
      updateProjectV2Field(input:$input) {
        projectV2Field { ... on ProjectV2SingleSelectField { options { id name } } }
      }
    }`, { input: { fieldId, singleSelectOptions: [...desired, ...extras] } });
    options = result.updateProjectV2Field.projectV2Field.options;
  }
  if (!project.views.nodes.some(view => view.layout === 'BOARD_LAYOUT')) {
    graphql(`mutation($id:ID!) {
      createProjectV2View(input:{projectId:$id, name:"Ticketing", layout:BOARD_LAYOUT}) {
        projectV2View { id }
      }
    }`, { id: projectId });
  }
  const { user, repository: repo } = graphql(`{
    user(login:"Molotooff") { id }
    repository(owner:"V1zefull", name:"ticketing") {
      issues(first:100, states:[OPEN]) { nodes { number } }
    }
  }`);
  graphql(`mutation($project:ID!, $user:ID!) {
    updateProjectV2Collaborators(input:{projectId:$project, collaborators:[{userId:$user, role:WRITER}]}) {
      clientMutationId
    }
  }`, { project: projectId, user: user.id });
  for (const { number } of repo.issues.nodes) {
    if (!moves.has(number)) moves.set(number, 'Backlog');
  }
}

console.log(project.url);
for (const [number, requested] of moves) {
  const { repository: repo } = graphql(`query($number:Int!) {
    repository(owner:"V1zefull", name:"ticketing") {
      issue(number:$number) { id closed }
    }
  }`, { number });
  if (!repo.issue) continue;
  const { addProjectV2ItemById: { item } } = graphql(`mutation($project:ID!, $issue:ID!) {
    addProjectV2ItemById(input:{projectId:$project, contentId:$issue}) {
      item { id fieldValueByName(name:"Status") {
        ... on ProjectV2ItemFieldSingleSelectValue { name }
      } }
    }
  }`, { project: projectId, issue: repo.issue.id });
  const status = repo.issue.closed ? 'Done' : requested;
  const current = item.fieldValueByName?.name;
  if (current === status || (current && status === 'Backlog')) continue;
  const option = options.find(o => o.name === status);
  if (!option) throw Error('В поле Status отсутствует ' + status);
  graphql(`mutation($input:UpdateProjectV2ItemFieldValueInput!) {
    updateProjectV2ItemFieldValue(input:$input) { clientMutationId }
  }`, { input: { projectId, fieldId, itemId: item.id, value: { singleSelectOptionId: option.id } } });
}
