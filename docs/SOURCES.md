# Реестр источников и инструментов

## Источники для программы 2027 · 28.12.2026

Сопоставляйте примеры с версией своего инструмента и лицензией модели. Ни одна внешняя служба не нужна для первого занятия. В учебных упражнениях используются оригинальные сценарии и условные числа.

| Недели | Где проверить механизм | На что обратить внимание |
| --- | --- | --- |
| 01–08 | [Архитектура Docker](https://docs.docker.com/get-started/docker-overview/) · [Compose](https://docs.docker.com/reference/compose-file/services/) · [Git bundle](https://git-scm.com/docs/git-bundle) · [Python](https://docs.python.org/3/tutorial/) | Изоляция процесса, границы снимка репозитория и проверка входных данных |
| 09–12 | [Токенизация](https://huggingface.co/docs/transformers/en/tokenizer_summary) · [Ollama](https://docs.ollama.com/api/chat) · [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) · [Open WebUI](https://docs.openwebui.com/getting-started/quick-start/) | Где движок принимает сообщения и кто хранит историю |
| 13–16 | [Политики PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) · [pgvector](https://github.com/pgvector/pgvector) · [Lewis и соавторы о RAG](https://arxiv.org/abs/2005.11401) | Разрешения, точный поиск, приближённый индекс и связь ответа с документом |
| 17–24 | [Спецификация MCP](https://modelcontextprotocol.io/specification/latest) · [OWASP для генеративного AI](https://genai.owasp.org/llm-top-10/) · [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) | Пределы доверия к входу, управлению инструментами и внешнему контенту |
| 25–28 | [Линейный слой](https://docs.pytorch.org/docs/stable/generated/torch.nn.Linear.html) · [Vaswani и соавторы об attention](https://arxiv.org/abs/1706.03762) | Размерности, маска внимания и остаточные связи. В практикуме используется упрощённая модель декодера |
| 29–32 | [Формат GGUF](https://github.com/ggml-org/ggml/blob/master/docs/gguf.md) · [KV-кэш](https://huggingface.co/docs/transformers/en/kv_cache) · [LoRA](https://arxiv.org/abs/2106.09685) · [QLoRA](https://arxiv.org/abs/2305.14314) | Какие данные хранятся, что меняется при обучении, как учитывать память |
| 33–36 | [RLHF](https://arxiv.org/abs/2203.02155) · [DPO](https://arxiv.org/abs/2305.18290) · [Исследование отказов моделей](https://arxiv.org/abs/2406.11717) · [NIST AI RMF](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf) | Область применимости результатов, ошибки отказов, устойчивость и качество. Наблюдения об отдельных моделях нельзя переносить на все сети |
| 37–40 | [Whisper](https://github.com/openai/whisper) · [Playwright](https://playwright.dev/python/docs/locators) | Поддержка языка, цена ошибки распознавания и проверяемая область действия |
| 41–48 | [LiteLLM](https://docs.litellm.ai/docs/routing) · [Резервирование SQLite](https://docs.python.org/3/library/sqlite3.html#sqlite3.Connection.backup) · [Резервирование PostgreSQL](https://www.postgresql.org/docs/current/backup.html) | Зависимости резервных путей, согласованный снимок, восстановление |

## Связь с преподавателем

- [Механизм подключения ChatGPT](https://developers.openai.com/plugins/deploy/connect-chatgpt) и [справка о пользовательских MCP](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) помогают проверить доступность функции. Права и название разделов могут зависеть от аккаунта.
- [Возможности голосового режима](https://help.openai.com/en/articles/20001274-chatgpt-voice) зависят от доступных подключений. При отсутствии инструмента запросите данные текстом в том же разговоре.
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions/quickstart-dashboard), [проверка полномочий](https://supabase.com/docs/guides/functions/auth) и [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) описывают границы сервера и личных записей.

## Дополнительный реестр базовой подготовки

**Редакция от 22.12.2026.** Назначение реестра — дать ученику путь к первоисточнику, а разработчику обоснование выбора инструментов. Материалы на внешних сайтах могут меняться и требовать регистрации. Страницы с учебными заданиями, стенды и платные услуги в академию не встроены. Анализ выполнялся по доступной документации, описаниям упражнений, текстам лицензий и журналам релизов. Реальные сервисы не подключались.

## Программа и профиль

| Источник | Что использовано | Пределы вывода |
|---|---|---|
| Техническое задание академии | Цель, начальный уровень, режимы времени, границы практики и приоритет первого релиза | Исходный профиль не засчитывает учебные навыки |
| [БАУМАНТЕХ, курс](https://ib.bmstu.ru/courses/informacionnaya-bezopasnost/bezopasnost-inform-infrastruct/) и [расписание](https://ib.bmstu.ru/courses/informacionnaya-bezopasnost/) | Условия, 130 часов, 24.03–26.05.2027, содержание, требования к ПК. См. [матрицу и 12-недельный план](BMSTU.md) | Доступны индексированные версии официальных страниц. Прямой запрос дал ошибку. Архитектура учебных образов не указана |
| [WEF, The Future of Jobs Report 2027](https://www.weforum.org/publications/the-future-of-jobs-report-2027), опубликован 03.12.2026 | Официальная сводка отмечает важность грамотной работы с ИИ, применения данных и аналитического мышления. В курсе эти цели соединены в объяснении решений по журналам и проверке полномочий агента | Опрос работодателей отражает их ожидания. Он не даёт индивидуального прогноза трудоустройства и не определяет требования МГТУ |

Основная траектория описана в [программе на год](../CURRICULUM.md). Темы привязаны к наблюдаемым результатам. В часах не учитывается получение университетского удостоверения.

## Первые четыре недели

| Навык | Что читать и что проверить |
|---|---|
| ОС и аппаратные ресурсы | [Operating Systems: Three Easy Pieces, введение](https://pages.cs.wisc.edu/~remzi/OSTEP/intro.pdf). Различайте время процессора, оперативную память, долговременное хранение и роль ОС |
| Уровни сети и Ethernet | [Модель OSI](https://www.cloudflare.com/learning/ddos/glossary/open-systems-interconnection-model-osi/) и [принцип работы коммутатора](https://www.cloudflare.com/learning/network-layer/what-is-a-network-switch/). Сравните адрес назначения кадра и адрес в IP-пакете |
| IPv4 | [RFC 1878](https://www.rfc-editor.org/rfc/rfc1878.html) в качестве справочной таблицы масок и [RFC 1122, §3.3.1](https://www.rfc-editor.org/rfc/rfc1122.html#section-3.3.1) для выбора следующего узла. В упражнениях /24 и /26. Не переносите механически формулу числа узлов на /31 и /32 |
| Учебные адреса | [RFC 5737](https://www.rfc-editor.org/info/rfc5737/) для документальных примеров и [RFC 1918](https://www.rfc-editor.org/rfc/rfc1918.html) для частного адресного пространства. В симуляторе пакеты рисуются локально. В отдельной ВМ используется закрытая частная сеть |
| Транспорт и порты | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html), [реестр IANA](https://www.iana.org/assignments/service-names-port-numbers/). Назначение порта в реестре не доказывает, какой процесс реально отвечает |
| DNS | [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035.html). Посмотрите формат записей, роль A и смысл TTL. Модель академии упрощает рекурсию и кэширование |
| Веб | [MDN, обзор HTTP](https://developer.mozilla.org/ru/docs/Web/HTTP/Guides/Overview) и [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html). Отделяйте получение кода ответа от отказа в передаче пакета. В учебной схеме HTTPS показан поверх TCP |
| Linux | [Курс Ubuntu по командной строке](https://ubuntu.com/os/docs/latest/tutorial/learn-the-command-line/the-linux-command-line-for-beginners/) и [справка chmod](https://man7.org/linux/man-pages/man1/chmod.1.html). Уточняйте текущий каталог, владельца и права до изменения. Учебная оболочка реализует только часть команд |

## Следующие уровни и личный стенд

| Инструмент | Как применять | Где проходит граница |
|---|---|---|
| [Ubuntu Server для ARM](https://ubuntu.com/download/server/arm), [проверка образа](https://documentation.ubuntu.com/security/software-integrity/image-verification/), [временная адресация](https://ubuntu.com/server/docs/configuring-networks/) | Личная ВМ, консоль и две закрытые подсети | Образ должен соответствовать процессору. В госте не задаём внешний шлюз |
| [VirtualBox 7.2](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/Introduction.html), [безопасность](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/Security.html), [режимы сети](https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/networkingdetails.html) | Один внутренний адаптер, проверка снимка, две учебные ВМ | NAT и мост не подходят для закрытой сети. Для macOS проверьте поддерживаемую версию и архитектуру |
| [Apple Virtualization](https://developer.apple.com/documentation/virtualization/running-gui-linux-in-a-virtual-machine-on-a-mac), [ограничения VMware Fusion](https://knowledge.broadcom.com/external/article/315609/features-of-windows-11-vm-on-vmware-fusi.html), [Rosetta в Linux](https://developer.apple.com/documentation/virtualization/running-intel-binaries-in-linux-vms) | Подбор ARM64-гостя и оценка переносимости | Трансляция исполняемого файла не решает несовместимость x86-образа |
| [Vagrant](https://developer.hashicorp.com/vagrant/intro), [VirtualBox provider](https://developer.hashicorp.com/vagrant/docs/providers/virtualbox) и [настройка архитектуры](https://developer.hashicorp.com/vagrant/docs/vagrantfile/machine_settings) | Сопоставить провайдер, box и архитектуру. В текущей документации указан VirtualBox 7.2.x | Совместимость отдельных компонентов не гарантирует запуск образов потока. Не запускайте неизвестный Vagrantfile |
| [Docker](https://docs.docker.com/engine/containers/run/) и [режим none](https://docs.docker.com/engine/network/drivers/none/) | Разобрать права процесса, файловую систему и сетевую изоляцию | Контейнер использует ядро хоста. В упражнениях исключены привилегированный режим, монтирование сокета и публичные порты |
| [Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/ChIOOpenSection.html) | Открывать синтетический файл захвата в отдельной ВМ и сравнивать поля пакетов со схемой академии | Записи рабочего трафика, активный захват на хосте и сторонние дампы исключены |
| [MITRE ATT&CK](https://attack.mitre.org/) и [компоненты данных](https://attack.mitre.org/datacomponents/) | Связывать защитную гипотезу с полями синтетического события и отмечать недостающие факты | Совпадение с описанием техники не доказывает инцидент. Для отчёта фиксируйте версию каталога |
| [OWASP ASVS](https://owasp.org/projects/asvs), [защита чувствительных данных](https://genai.owasp.org/llm2026/llm022026-sensitive-information-disclosure/), [контроль автономных агентов](https://genai.owasp.org/agentic-applications-2026/asi10-rogue-agents/) | Проектировать проверки прав, границы контекста RAG и подтверждение действий в будущей лаборатории ИИ | Только вымышленные документы, списки разрешений и безопасные тестовые действия. Реальные ключи исключены |

Инструкции и критерии готовности собраны в [руководстве по личному стенду](LAB_SETUP.md). Проверку подлинности установочных материалов выполняют до работы с синтетическими данными.

## Образовательные платформы

| Площадка | Полезный принцип | Применение в академии |
|---|---|---|
| [Cisco Networking Academy](https://www.netacad.com/) и [Packet Tracer](https://www.netacad.com/skillsforall/files/Cisco_Packet_Tracer_Download_and_Installation_Instructions.pdf) | Переход от схемы к проверке поведения узлов | В первых уроках ученик меняет один параметр и наблюдает место отказа. Для сложных топологий можно освоить Packet Tracer отдельно на совместимом компьютере. В инструкции Cisco указаны Windows, Linux и macOS |
| [Brilliant](https://brilliant.org/science/) | Небольшие действия с быстрой обратной связью | Перед новой задачей ученик видит объяснение причин и получает дополнительную проверку после помощи |
| [TryHackMe, Blue Team Introduction](https://tryhackme.com/module/blue-team-introduction) и [методика SOC L1](https://tryhackme.com/resources/blog/introducing-the-revamped-soc-level-1-learning-path) | Сначала разобраться в роли аналитика и работе с сигналами | План уровня 3 начинается с контекста события и источника, затем переходит к инструментам |
| [LetsDefend](https://app.letsdefend.io/path/soc-analyst-learning-path) | Принять решение по предупреждению и документировать обоснование | В план расследования включена оценка достаточности доказательств |
| [CyberDefenders](https://cyberdefenders.org/blue-team-labs/) | Сопоставить несколько артефактов в одном расследовании | Планируемый практикум проверяет временную шкалу и непротиворечивость выводов |

Внешняя практика факультативна. Для неё подходят только явно разрешённые задания, использующие синтетические данные внутри выделенного стенда. Если происхождение данных, цена или границы доступа неясны, оставайтесь в собственной учебной среде. Бесплатность и региональная доступность каждого внешнего упражнения не подтверждены. Материалы этих платформ не копируются.

## GitHub и лицензии

Ни один из перечисленных проектов не входит в поставку исходного кода академии. Номер версии в таблице показывает обнаруженный выпуск при проверке активности. Он не фиксирует рекомендуемую версию установки. Осмотр доступных документов не заменяет аудит исходного кода, зависимостей и конкретного образа.

| Репозиторий и признак активности | Лицензия | Пригодность и безопасность |
|---|---|---|
| [wazuh/wazuh](https://github.com/wazuh/wazuh) · [релизы, в т.ч. 5.0.0](https://github.com/wazuh/wazuh/releases) | [LICENSE](https://github.com/wazuh/wazuh/blob/main/LICENSE). Для основной части GPL-2.0, для движка AGPL-3.0-or-later. Отдельные общие библиотеки допускают выбор между этими условиями. Проверять выбранный тег и файлы компонентов | Будущий лабораторный мониторинг. В [Quickstart](https://documentation.wazuh.com/current/quickstart.html) указаны Linux x86-64 и ARM64. Требует заметных ресурсов. Использовать только учебные ВМ, отключить автоматические действия на этапе знакомства. Не устанавливать агент на рабочий компьютер |
| [opensearch-project/OpenSearch](https://github.com/opensearch-project/OpenSearch) · [релизы, в т.ч. 3.10.0](https://github.com/opensearch-project/OpenSearch/releases) | Apache-2.0 по сведениям репозитория, учитывать NOTICE и сторонние модули | Поиск по синтетическим событиям. Сверять [совместимость ОС](https://docs.opensearch.org/latest/install-and-configure/os-comp/) и [требования JVM и памяти](https://docs.opensearch.org/latest/install-and-configure/install-opensearch/). Не выносить демонстрационную конфигурацию за пределы ВМ. Не подменять им произвольно Wazuh Indexer |
| [keycloak/keycloak](https://github.com/keycloak/keycloak) · [релизы, в т.ч. 26.8.4](https://github.com/keycloak/keycloak/releases) | [Apache-2.0](https://github.com/keycloak/keycloak/blob/main/LICENSE.txt) | Отдельная модель ролей и выдачи доступа. Сверять [поддерживаемую конфигурацию контейнера](https://www.keycloak.org/server/containers), архитектуру и патчи. Использовать отдельные учебные аккаунты. Исключить публикацию консоли и повторное использование демонстрационных паролей |
| [hashicorp/vagrant](https://github.com/hashicorp/vagrant) · [установочные пакеты, в т.ч. 2.4.9 для macOS AMD64 и ARM64](https://developer.hashicorp.com/vagrant/install) | [Business Source License 1.1](https://github.com/hashicorp/vagrant/blob/main/LICENSE) для версий от 2.4.3 по тексту файла. Ограничения отличаются от стандартных открытых лицензий. Не включать в дистрибутив | Инструмент самостоятельной подготовки на личной машине. Сверить [провайдера и формат box](https://developer.hashicorp.com/vagrant/docs/providers/basic_usage), проверить настройку [общих папок](https://developer.hashicorp.com/vagrant/docs/synced-folders) и сетей, изучить исполняемую конфигурацию до использования |

### Что проверить перед будущей интеграцией

1. Запишите цель, владельца репозитория, точный тег или commit, дату выпуска и выбранные платформы. Сверьте документацию для этой версии.
2. Прочитайте LICENSE, NOTICE, лицензии подмодулей, условия на образы и дополнительные компоненты. При изменении или распространении отдельно оцените обязательства.
3. Проверьте сообщения разработчиков о безопасности и поддерживаемую ветку. При отсутствии подходящих исправлений отложите интеграцию. Сверьте подпись или контрольные суммы из доверенного источника. Закрепите образ по digest.
4. На отдельной личной ВМ оцените сетевые интерфейсы, требуемые права и ресурсы. Не публикуйте сервисы, не подключайте журналы хоста и не передавайте данные аналитическим сервисам. Протестируйте восстановление из резервной копии.
5. Занесите в отчёт подтверждённую конфигурацию, известные ограничения, откат и дату повторной проверки. Пересматривайте источники перед каждым квартальным выпуском и перед поступлением в университет.

