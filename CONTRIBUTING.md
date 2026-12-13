# Как работаем в Ticketing

1. Создай Issue по форме «Задача». Опиши наблюдаемый результат и примеры проверки. Когда оба согласны с критериями, переведи карточку из **Backlog** в **To Do**.
2. Создай от актуальной `main` ветку вида `feature/1-reserve-seat`, `fix/2-expired-hold`, `refactor/3-booking`, `test/4-limits` или `chore/5-ci`. Номер указывает на Issue. У каждого одновременно до одной задачи в **In Progress** и одной в **Code Review**.
3. Оформляй коммиты по [Conventional Commits](https://www.conventionalcommits.org/ru/v1.0.0/), например `feat: hold a seat for ten minutes`. Одна задача — один PR. Ориентир до 400 изменённых строк, крупную работу лучше разделить при планировании.
4. Открой PR в `main` по шаблону и добавь отдельную строку `Closes #1` со своим номером. На доске одна карточка Issue. Автор PR становится Assignee, второй участник (V1zefull или Molotooff) получает запрос на ревью после выхода из черновика.
5. Исправления отправляй в ту же ветку. Ответь на замечания и запроси ревью повторно. Ревьюер разрешает обсуждения и нажимает **Approve** на последней версии.
6. Автор выбирает **Squash and merge** после успешных проверок и актуального одобрения. Сохраняем исходную ветку. Прямые изменения и force push в `main` исключаем по договорённости.

## Как читать результаты

- **Build and test** проверяет зависимости NuGet (высокая и критическая уязвимость останавливает восстановление), компиляцию, анализаторы .NET, nullable и форматирование. Пока каталога с тестовыми проектами нет, этап Test пропускается. Покрытие строк видно в сводке запуска, минимального порога нет.
- **Secret scanning** проверяет новые коммиты с Gitleaks. **PR validation** проверяет номер задачи и заполнение разделов. Превышение 400 строк даёт предупреждение.
- **Ticketing / Review** должен стать зелёным после одобрения второго участника и разрешения обсуждений. После новых коммитов нужно новое одобрение. Если последнее обсуждение разрешили уже после Approve, обнови описание PR или запусти **Actions → Ticketing → Run workflow** для `main`, чтобы пересчитать статус.
- На GitHub Free в этом приватном репозитории красный статус служит сигналом остановиться. Сам GitHub позволяет участникам с Write обойти договорённость.

Для локальной проверки из корня используй .NET SDK 10.

```sh
dotnet restore src/ticketing/ticketing.slnx
dotnet build src/ticketing/ticketing.slnx --configuration Release --no-restore -warnaserror
dotnet format whitespace src/ticketing/ticketing.slnx --verify-no-changes --no-restore
dotnet test src/ticketing/ticketing.slnx --configuration Release --no-build
```

## Комментарии на ревью

`[blocker]` — критическая ошибка, `[fix]` — обязательное исправление, `[question]` — обсудить до слияния. Для обязательных правок выбери **Request changes**. Пометки `[suggestion]`, `[nit]` и `[praise]` обозначают предложение, мелочь и удачное решение. По ним достаточно ответить и завершить обсуждение.

## Первый запуск доски

После слияния настроек в `main` владелец V1zefull выполняет следующие действия.

1. В [Settings → General](https://github.com/V1zefull/ticketing/settings) оставь **Allow squash merging** и выключи **Automatically delete head branches**, если оно включено.
2. Для личного Projects требуется отдельная авторизация. По [инструкции GitHub для личных проектов](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/automating-projects-using-actions#example-workflow-authenticating-with-a-personal-access-token) создай токен с доступом к проекту и приватному репозиторию. Сохрани значение только в [Settings → Secrets and variables → Actions → New repository secret](https://github.com/V1zefull/ticketing/settings/secrets/actions/new) под именем `TICKETING_PROJECT_TOKEN`.
3. Открой [Actions → Ticketing](https://github.com/V1zefull/ticketing/actions/workflows/team.yml), выбери **Run workflow → main**. В журнале **Sync the project** появится ссылка на доску. Без секрета продолжат работать проверки и назначение ревьюеров.
4. Запуск создаёт связанный приватный проект **Ticketing** или использует уже привязанный приватный проект с таким именем. Он добавляет представление Board, настраивает пять статусов, даёт Molotooff роль Write на доске и подхватывает открытые задачи. Для повторной синхронизации используй ту же кнопку.
5. Проверьте переходы на Issue №1. В PR №2 укажите `Closes #1` в описании. Для запуска CI на уже открытом PR подтяните в его ветку обновлённую `main`. Шаблоны применяются к новым задачам и PR.

| Событие | Статус карточки |
| --- | --- |
| Создана задача | Backlog |
| Участники согласовали критерии | To Do, перенос вручную |
| Создана ветка с номером задачи, открыт черновик или запрошены изменения | In Progress |
| Открыт связанный PR для ревью или проверка запрошена повторно | Code Review |
| Связанный PR слит в main или задача закрыта | Done |
| PR закрыт без слияния / Issue открыта повторно | In Progress / To Do |
