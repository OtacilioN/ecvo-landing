import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { blogPosts, featuredBlogPost } from "../data/blog-posts.mjs";
import { modalities, monthlyPromotion, recruitment, schedule, site, storePromotion, teachers } from "../data/ecvo-content.mjs";
import { originStory } from "../data/origin-story.mjs";
import { testimonials } from "../data/testimonials.mjs";

const root = resolve(import.meta.dirname, "..");
const failures = [];
const retiredReferencePattern = new RegExp("d[ií]namos?\\s+suplementos", "i");
const activeTeacherNames = [teachers.vinicius.name, "Prof. Oyama", "Sensei Adriano", "Prof. Ewerton"];
const teachersOnHold = ["Prof. Anderson", "Prof. Dimitri", "Prof. Rodrigo", "Prof. Sauro"];
const modalitiesWithoutPublishedSchedule = [
  "kickboxing-funcional-aeroboxe-joao-pessoa",
  "karate-joao-pessoa",
  "judo-turma-kids-joao-pessoa",
  "mma-joao-pessoa",
];

function expect(condition, message) {
  if (!condition) failures.push(message);
}

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}

async function read(relativePath) {
  return readFile(resolve(root, relativePath), "utf8");
}

function schemaBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, contents]) => JSON.parse(contents.trim()));
}

const home = await read("index.html");
const homeHead = home.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
const homeSchemas = schemaBlocks(home).flat();
const homeBusiness = homeSchemas.find((schema) => (
  Array.isArray(schema["@type"])
    ? schema["@type"].includes("LocalBusiness")
    : schema["@type"] === "LocalBusiness"
));

expect(home.includes(`<title>${site.homeTitle}</title>`), "index.html: title deve usar o posicionamento geral da ECVO");
expect(home.includes(`<meta property="og:title" content="${site.homeTitle}" />`), "index.html: OG title deve ser igual ao title geral");
expect(home.includes(`<meta name="twitter:title" content="${site.homeTitle}" />`), "index.html: Twitter title deve ser igual ao title geral");
expect(home.includes(`<h1 id="hero-title">${site.positioning}</h1>`), "index.html: H1 deve apresentar a ECVO como escola de lutas e artes marciais sem animação que atrase o LCP");
expect(!home.match(/<section class="hero"[\s\S]*?<\/section>/)?.[0].includes("data-reveal"), "index.html: conteúdo inicial do hero não pode ficar oculto por animação");
expect(/rel="preload" as="style" href="styles\.css\?v=\d+"/.test(homeHead), "index.html: CSS principal deve ser carregado sem bloquear a renderização");
expect(homeBusiness?.description?.startsWith(site.positioning), "index.html: LocalBusiness deve começar pelo posicionamento geral da ECVO");
expect(homeBusiness?.address?.streetAddress === site.address, "index.html: streetAddress deve usar o endereço canônico");
expect(homeBusiness?.address?.postalCode === site.postalCode, "index.html: postalCode deve usar o CEP canônico");
expect(homeBusiness?.hasMap === site.mapUrl, "index.html: hasMap deve usar a localização canônica");
const tuesdayThursdayHours = homeBusiness?.openingHoursSpecification?.find(({ dayOfWeek }) => (
  JSON.stringify(dayOfWeek) === JSON.stringify(["Tuesday", "Thursday"])
));
expect(tuesdayThursdayHours?.closes === "22:00", "index.html: JSON-LD deve manter a ECVO aberta até 22:00 às terças e quintas");
expect(modalities.length === 12, "data/ecvo-content.mjs: o catálogo deve manter doze modalidades");
expect(home.includes("<dt>11</dt>"), "index.html: contador público deve informar onze modalidades oferecidas pela ECVO");
const homePromotion = home.match(/<aside class="hero-offer"[\s\S]*?<\/aside>/)?.[0] ?? "";
expect(homePromotion.includes(monthlyPromotion.headline), "index.html: chamada da promoção de mensalidade ausente");
expect(homePromotion.includes(`<s>R$ ${monthlyPromotion.basePrice}</s>`), "index.html: preço-base da promoção ausente");
expect(homePromotion.includes(`R$ ${monthlyPromotion.promotionalPrice}<small>/mês</small>`), "index.html: preço promocional da mensalidade ausente");
expect(homePromotion.includes(monthlyPromotion.condition), "index.html: condição de adimplência da promoção ausente");
expect(home.includes('data-cta-position="hero-promotion"'), "index.html: CTA da promoção deve manter rastreamento próprio");
const storeSection = home.match(/<aside class="store-promotion"[\s\S]*?<\/aside>/)?.[0] ?? "";
expect(storeSection.includes(storePromotion.kicker), "index.html: identificação da Loja de Combate ausente");
expect(storeSection.includes(storePromotion.headline), "index.html: título da Loja de Combate ausente");
expect(normalizeWhitespace(storeSection).includes(storePromotion.description), "index.html: descrição da Loja de Combate fora da fonte canônica");
expect(storeSection.includes(storePromotion.ctaLabel), "index.html: CTA da Loja de Combate ausente");
expect(storeSection.includes(`href="${storePromotion.url}"`), "index.html: URL da Loja de Combate incorreta");
expect(storeSection.includes('target="_blank" rel="noopener noreferrer"'), "index.html: link da Loja de Combate deve abrir com segurança em nova aba");
expect(storeSection.includes('data-track="store_click"'), "index.html: evento da Loja de Combate ausente");
expect(storeSection.includes('data-cta-position="store-promotion"'), "index.html: CTA da Loja de Combate deve manter rastreamento próprio");
const careersSection = home.match(/<section class="section careers-section"[\s\S]*?<\/section>/)?.[0] ?? "";
expect(careersSection.includes(recruitment.headline), "index.html: título da seção Trabalhe conosco ausente");
for (const role of recruitment.roles) {
  expect(careersSection.includes(role), `index.html: vaga para professor de ${role} ausente`);
}
expect(careersSection.includes(recruitment.ctaLabel), "index.html: CTA da seção Trabalhe conosco ausente");
expect(careersSection.includes('data-track="whatsapp_click"'), "index.html: evento de WhatsApp da seção Trabalhe conosco ausente");
expect(careersSection.includes('data-cta-position="careers"'), "index.html: CTA da seção Trabalhe conosco deve manter rastreamento próprio");
const careersWhatsapp = careersSection.match(/href="(https:\/\/wa\.me\/[^\"]+)"/)?.[1] ?? "";
expect(decodeURIComponent(careersWhatsapp).includes(recruitment.whatsappMessage), "index.html: mensagem de WhatsApp da seção Trabalhe conosco fora da fonte canônica");
expect(careersSection.includes(recruitment.spaceRental.headline), "index.html: título da subseção de locação de espaço ausente");
expect(normalizeWhitespace(careersSection).includes(recruitment.spaceRental.description), "index.html: explicação da locação de espaço fora da fonte canônica");
expect(careersSection.includes(recruitment.spaceRental.ctaLabel), "index.html: CTA da locação de espaço ausente");
expect(careersSection.includes('data-cta-position="space-rental"'), "index.html: CTA da locação de espaço deve manter rastreamento próprio");
const rentalWhatsapp = careersSection.match(/href="(https:\/\/wa\.me\/[^\"]+)" data-track="whatsapp_click" data-cta-position="space-rental"/)?.[1] ?? "";
expect(decodeURIComponent(rentalWhatsapp).includes(recruitment.spaceRental.whatsappMessage), "index.html: mensagem de WhatsApp da locação de espaço fora da fonte canônica");
const offeredServiceNames = (homeBusiness?.makesOffer ?? []).map((offer) => offer?.itemOffered?.name);
expect(offeredServiceNames.length === modalities.filter((item) => !item.independentTeacher && !item.interestOnly).length, "index.html: makesOffer deve representar apenas modalidades oferecidas pela ECVO");
for (const modality of modalities.filter((item) => !item.independentTeacher && !item.interestOnly)) {
  expect(offeredServiceNames.includes(`Aulas de ${modality.name} em João Pessoa`), `index.html: makesOffer de ${modality.name} ausente`);
}
expect(!offeredServiceNames.some((name) => /Karatê Adulto|Aulas de Karatê em João Pessoa/.test(name)), "index.html: Karatê Adulto independente não pode constar como oferta da ECVO");
expect(home.includes(site.reference), "index.html: ponto de referência ausente");
expect(!/Academia de Jiu-Jitsu/i.test(homeHead), "index.html: metadados gerais não podem definir a ECVO como academia de Jiu-Jitsu");

const publicTeacherSection = home.match(/<section class="section professores"[\s\S]*?<\/section>/)?.[0] ?? "";
const publicHomeSchedule = home.match(/<!-- schedule:start -->([\s\S]*?)<!-- schedule:end -->/)?.[1] ?? "";
const publishedClasses = schedule.flatMap(({ classes }) => classes);

expect(Object.keys(teachers).length === activeTeacherNames.length, "data/ecvo-content.mjs: quantidade de professores ativos incorreta");
expect((publicTeacherSection.match(/class="professor-profile(?:\s|\")/g) || []).length === activeTeacherNames.length, "index.html: quantidade de professores ativos incorreta");
for (const teacherName of activeTeacherNames) {
  expect(publicTeacherSection.includes(teacherName), `index.html: ${teacherName} deve permanecer na seção de professores`);
}
expect(normalizeWhitespace(publicTeacherSection).includes(teachers.ewerton.summary), "index.html: resumo do professor Ewerton fora de sincronia");
expect(publicTeacherSection.includes('href="/jiu-jitsu-joao-pessoa/#professores"'), "index.html: link para a biografia do professor Ewerton ausente");
for (const teacher of Object.values(teachers)) {
  await access(resolve(root, teacher.image.slice(1))).catch(() => {
    failures.push(`data/ecvo-content.mjs: foto de ${teacher.name} não encontrada: ${teacher.image}`);
  });
}
for (const teacherName of teachersOnHold) {
  expect(!home.includes(teacherName), `index.html: ${teacherName} não deve aparecer publicamente`);
}
expect(publishedClasses.length === 30, "data/ecvo-content.mjs: a grade confirmada deve conter 30 aulas");
expect(publishedClasses.every((entry) => entry.length === 3), "data/ecvo-content.mjs: horários públicos não devem armazenar nome de professor");
expect((publicHomeSchedule.match(/class="aula"/g) || []).length === publishedClasses.length, "index.html: grade pública fora de sincronia com a fonte");
expect((publicHomeSchedule.match(/class="dia"/g) || []).length === schedule.length, "index.html: quantidade de dias da grade fora de sincronia");
expect(!publicHomeSchedule.includes("aula-prof"), "index.html: grade não deve exibir nome de professor");
expect(home.includes('<li data-mod="karate">Krav Maga</li>'), "index.html: legenda da grade deve incluir Krav Maga");
expect(home.includes('<li data-mod="jiujitsu">JiuJitsu/NoGi</li>'), "index.html: legenda deve incluir JiuJitsu/NoGi");
expect(home.includes('<li data-mod="jiujitsu">Jiu-Jitsu Kids</li>'), "index.html: legenda deve incluir Jiu-Jitsu Kids");
expect(home.includes('<li data-mod="boxe">Boxe</li>'), "index.html: legenda da grade deve incluir Boxe");
expect((publicHomeSchedule.match(/data-mod="boxe"[^>]*><span class="aula-hora">19:00<\/span><span class="aula-info"><span class="aula-nome">Boxe<\/span>/g) || []).length === 3, "index.html: grade deve incluir três aulas de Boxe às 19:00");
expect((publicHomeSchedule.match(/data-mod="jiujitsu"[^>]*><span class="aula-hora">18:00<\/span><span class="aula-info"><span class="aula-nome">Jiu-Jitsu Kids<\/span>/g) || []).length === 2, "index.html: grade deve incluir duas aulas de Jiu-Jitsu Kids às 18:00");
expect((publicHomeSchedule.match(/<span class="aula-nome">JiuJitsu\/NoGi<\/span>/g) || []).length === 2, "index.html: Jiu-Jitsu e NoGi devem compartilhar as duas entradas da grade");
expect((publicHomeSchedule.match(/data-mod="karate"[^>]*><span class="aula-hora">21:00<\/span><span class="aula-info"><span class="aula-nome">Krav Maga<\/span>/g) || []).length === 2, "index.html: Krav Maga deve usar o destaque visual correto nas duas aulas");
expect(!modalitiesWithoutPublishedSchedule.some((slug) => publishedClasses.some(([, slugs]) => slugs.split(" ").includes(slug))), "data/ecvo-content.mjs: modalidade sem grade confirmada não pode ter horário publicado");
const boxing = modalities.find((item) => item.slug === "boxe-joao-pessoa");
expect(boxing?.teacherIds?.length === 1 && boxing.teacherIds[0] === "vinicius", "data/ecvo-content.mjs: Boxe deve ter o professor Vinícius Oliveira");
expect(publishedClasses.filter(([, slug]) => slug === "boxe-joao-pessoa").length === 3, "data/ecvo-content.mjs: Boxe deve ter três aulas publicadas");
expect(!recruitment.roles.includes("Boxe") && !careersSection.includes("Boxe"), "index.html: Boxe não deve anunciar vaga de professor");
for (const day of ["Segunda", "Quarta", "Sexta"]) {
  const dayClasses = schedule.find((item) => item.day === day)?.classes ?? [];
  expect(dayClasses.some(([time, slug]) => time === "19:00" && slug === "boxe-joao-pessoa"), `data/ecvo-content.mjs: Boxe deve ter aula na ${day} às 19:00`);
  expect(!dayClasses.some(([time, slug]) => time === "19:00" && slug.split(" ").some((item) => item.startsWith("kickboxing"))), `data/ecvo-content.mjs: ${day} às 19:00 deve ser Boxe`);
}
const karateKidsClasses = publishedClasses.filter(([, slugs]) => slugs.split(" ").includes("karate-turma-kids-joao-pessoa"));
expect(karateKidsClasses.length === 4, "data/ecvo-content.mjs: Karatê - Turma Kids deve ter quatro aulas publicadas");
expect(karateKidsClasses.filter(([time]) => time === "10:00").length === 2, "data/ecvo-content.mjs: Karatê - Turma Kids deve ter duas aulas às 10:00");
expect(karateKidsClasses.filter(([time]) => time === "15:00").length === 2, "data/ecvo-content.mjs: Karatê - Turma Kids deve ter duas aulas às 15:00");
for (const day of ["Terça", "Quinta"]) {
  const dayClasses = schedule.find((item) => item.day === day)?.classes ?? [];
  expect(dayClasses.some(([time, slug]) => time === "10:00" && slug === "karate-turma-kids-joao-pessoa"), `data/ecvo-content.mjs: Karatê - Turma Kids deve ter aula na ${day} às 10:00`);
  expect(dayClasses.some(([time, slug]) => time === "15:00" && slug === "karate-turma-kids-joao-pessoa"), `data/ecvo-content.mjs: Karatê - Turma Kids deve ter aula na ${day} às 15:00`);
  expect(dayClasses.some(([time, slug]) => time === "21:00" && slug === "krav-maga-joao-pessoa"), `data/ecvo-content.mjs: Krav Maga deve ter aula na ${day} às 21:00`);
  expect(dayClasses.some(([time, slug, name]) => time === "18:00" && slug === "jiu-jitsu-joao-pessoa" && name === "Jiu-Jitsu Kids"), `data/ecvo-content.mjs: Jiu-Jitsu Kids deve ter aula na ${day} às 18:00`);
  expect(dayClasses.some(([time, slug]) => time === "19:00" && slug === "jiu-jitsu-joao-pessoa nogi-joao-pessoa"), `data/ecvo-content.mjs: Jiu-Jitsu deve ter aula na ${day} às 19:00`);
  expect(dayClasses.some(([time, slug]) => time === "20:00" && slug === "muay-thai-joao-pessoa"), `data/ecvo-content.mjs: Muay Thai deve ter aula na ${day} às 20:00`);
}
for (const [slug, classCount] of [["jiu-jitsu-joao-pessoa", 4], ["nogi-joao-pessoa", 2], ["muay-thai-joao-pessoa", 2]]) {
  expect(publishedClasses.filter(([, slugs]) => slugs.split(" ").includes(slug)).length === classCount, `data/ecvo-content.mjs: ${slug} deve ter ${classCount} aulas publicadas`);
}
for (const slug of ["jiu-jitsu-joao-pessoa", "nogi-joao-pessoa"]) {
  const modality = modalities.find((item) => item.slug === slug);
  expect(modality && !modality.interestOnly, `data/ecvo-content.mjs: ${slug} deve estar ativo`);
  const expectedTeacherIds = slug === "jiu-jitsu-joao-pessoa" ? ["ewerton"] : [];
  expect(JSON.stringify(modality?.teacherIds ?? []) === JSON.stringify(expectedTeacherIds), `data/ecvo-content.mjs: professor associado a ${slug} incorreto`);
  expect(!recruitment.roles.includes(modality?.name) && !careersSection.includes(modality?.name), `index.html: ${slug} não deve anunciar vaga de professor`);
}
const kravMagaClasses = publishedClasses.filter(([, slugs]) => slugs.split(" ").includes("krav-maga-joao-pessoa"));
expect(kravMagaClasses.length === 2, "data/ecvo-content.mjs: Krav Maga deve ter duas aulas publicadas");
for (const slug of ["karate-turma-kids-joao-pessoa", "krav-maga-joao-pessoa"]) {
  const modality = modalities.find((item) => item.slug === slug);
  expect(JSON.stringify(modality?.teacherIds) === JSON.stringify(["adriano"]), `data/ecvo-content.mjs: ${slug} deve estar associado somente ao Sensei Adriano`);
}

const generalistPages = [
  "index.html",
  "modalidades/index.html",
  "depoimentos-alunos/index.html",
  "alunos-graduados/index.html",
  "historia-ecvo/index.html",
  "wellhub-joao-pessoa/index.html",
  "totalpass-joao-pessoa/index.html",
  "blog/index.html",
];

for (const relativePath of generalistPages) {
  const html = relativePath === "index.html" ? home : await read(relativePath);
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
  const titleSignals = [
    head.match(/<title>([^<]+)<\/title>/)?.[1],
    head.match(/<meta property="og:title" content="([^"]+)"\s*\/?>/)?.[1],
    head.match(/<meta name="twitter:title" content="([^"]+)"\s*\/?>/)?.[1],
  ];

  expect(titleSignals.every(Boolean), `${relativePath}: title, OG title e Twitter title devem estar completos`);
  expect(new Set(titleSignals).size === 1, `${relativePath}: title, OG title e Twitter title devem ser iguais`);
  expect(
    titleSignals.every((title) => !/(?:Jiu-Jitsu|NoGi)/i.test(title ?? "")),
    `${relativePath}: títulos generalistas não podem posicionar a ECVO como Jiu-Jitsu ou NoGi`,
  );
}

for (const modality of modalities) {
  const relativePath = `${modality.slug}/index.html`;
  const html = await read(relativePath);
  const url = `${site.url}/${modality.slug}/`;
  const whatsappLinks = [...html.matchAll(/href="(https:\/\/wa\.me\/[^\"]+)"/g)].map(([, link]) => link);
  const schemas = schemaBlocks(html).flat();

  if (modality.independentTeacher) {
    const teacher = modality.independentTeacher;
    expect(html.includes(`<title>${modality.title}</title>`) && html.includes(`<link rel="canonical" href="${url}" />`), `${relativePath}: título e canonical incorretos`);
    expect(html.includes(modality.hero) && html.includes("manhãs de sábado") && html.includes(teacher.phone), `${relativePath}: informação sobre locação e contato direto ausente`);
    expect(html.includes("Até 14 anos") && html.includes('href="/karate-turma-kids-joao-pessoa/"') && html.includes("Karatê Kids da ECVO"), `${relativePath}: recomendação da turma Kids para crianças de até 14 anos ausente`);
    expect(home.includes("Para crianças de até 14 anos, recomendamos o Karatê Kids da ECVO."), "index.html: orientação entre Karatê Kids e professor parceiro ausente");
    expect(whatsappLinks.length >= 3 && whatsappLinks.every((link) => link.startsWith(`https://wa.me/${teacher.whatsapp}?`) && decodeURIComponent(link).includes(teacher.message)), `${relativePath}: todos os contatos devem direcionar ao professor Dennys`);
    expect(!schemas.some((schema) => schema["@type"] === "Service"), `${relativePath}: aula independente não deve constar como serviço da ECVO`);
    expect(schemas.some((schema) => schema["@type"] === "FAQPage" && schema.mainEntity.length === modality.faq.length), `${relativePath}: FAQ estruturado incorreto`);
    expect(!html.includes("modality-schedule-grid") && !schedule.some(({ day, classes }) => day === "Sábado" || classes.some(([, slugs]) => slugs.split(" ").includes(modality.slug))), `${relativePath}: aula independente não pode entrar na grade oficial`);
    expect(home.includes(`href="/${modality.slug}/"`), `index.html: link para ${modality.slug} ausente`);
    continue;
  }

  expect((html.match(/<h1[ >]/g) || []).length === 1, `${relativePath}: deve ter exatamente um H1`);
  expect(html.includes(`<title>${modality.title}</title>`), `${relativePath}: title incorreto`);
  expect(html.includes(`<link rel="canonical" href="${url}" />`), `${relativePath}: canonical incorreto`);
  expect(html.includes(`<meta property="og:url" content="${url}" />`), `${relativePath}: OG URL incorreta`);
  expect(html.includes('meta name="twitter:card"'), `${relativePath}: Twitter metadata ausente`);
  expect(!html.includes("noindex"), `${relativePath}: não pode ter noindex`);
  expect(html.includes('aria-label="Caminho de navegação"'), `${relativePath}: breadcrumb visível ausente`);
  expect((html.match(/<details>/g) || []).length === modality.faq.length, `${relativePath}: FAQ visível fora de sincronia`);
  expect(html.includes('data-track="whatsapp_click"'), `${relativePath}: evento de WhatsApp ausente`);
  expect(html.includes('data-track="schedule_view"'), `${relativePath}: evento de horários ausente`);
  expect(html.includes('data-track="map_click"'), `${relativePath}: evento de mapa ausente`);
  expect(/class="whatsapp-float"[^>]*><svg/.test(html), `${relativePath}: botão flutuante deve usar o ícone do WhatsApp`);
  expect(html.includes(site.address), `${relativePath}: endereço canônico ausente`);
  expect(html.includes(site.postalCode), `${relativePath}: CEP canônico ausente`);
  expect(html.includes(site.reference), `${relativePath}: ponto de referência ausente`);
  if (modality.slug === "karate-turma-kids-joao-pessoa") {
    expect(html.includes("crianças de até 14 anos"), `${relativePath}: idade indicada para Karatê Kids ausente`);
    expect(home.includes("Karatê Kids da ECVO para crianças de até 14 anos"), "index.html: faixa etária do Karatê Kids ausente");
  }
  expect(whatsappLinks.length >= 3, `${relativePath}: CTAs de WhatsApp insuficientes`);
  expect(whatsappLinks.every((link) => decodeURIComponent(link).includes(`página de ${modality.name}`)), `${relativePath}: mensagem de WhatsApp não é específica`);
  if (modality.interestOnly) {
    expect(!schemas.some((schema) => ["Service", "Offer"].includes(schema["@type"])), `${relativePath}: captação de interesse não deve anunciar serviço ou oferta ativa`);
    expect(!html.includes("Agendar primeira aula") && !html.includes("modality-schedule-grid"), `${relativePath}: não deve oferecer agendamento ou exibir grade`);
    expect(html.includes("Professor e horários em definição.") && html.includes("Registrar meu interesse"), `${relativePath}: estado e CTA de interesse ausentes`);
    expect(whatsappLinks.every((link) => decodeURIComponent(link).includes(modality.cta.message)), `${relativePath}: CTAs devem usar a mensagem de interesse`);
    expect(!/Samuel|\b20h\b|20:00/i.test(html), `${relativePath}: não deve manter professor ou horário anterior`);
  } else {
    expect(schemas.some((schema) => schema['@type'] === 'Service'), `${relativePath}: Service JSON-LD ausente`);
  }
  if (["jiu-jitsu-joao-pessoa", "nogi-joao-pessoa"].includes(modality.slug)) {
    expect(html.includes("Agendar primeira aula") && html.includes("modality-schedule-grid"), `${relativePath}: ${modality.name} deve permitir agendamento e exibir grade`);
    expect(!/Samuel|em definição|registrar meu interesse/i.test(html), `${relativePath}: não deve divulgar professor anterior nem estado de interesse`);
    expect((html.match(/<time>19:00<\/time>/g) || []).length === 2 && html.includes("<h3>Terça</h3>") && html.includes("<h3>Quinta</h3>"), `${relativePath}: ${modality.name} deve exibir terça e quinta às 19:00`);
    const kidsClasses = html.match(/<time>18:00<\/time><span><strong>Jiu-Jitsu Kids<\/strong>/g) ?? [];
    const expectedKidsClasses = modality.slug === "jiu-jitsu-joao-pessoa" ? 2 : 0;
    expect(kidsClasses.length === expectedKidsClasses, `${relativePath}: quantidade incorreta de aulas de Jiu-Jitsu Kids às 18:00`);
    expect(whatsappLinks.every((link) => decodeURIComponent(link).includes("primeiro treino")), `${relativePath}: WhatsApp deve tratar de primeiro treino`);
  }
  if (modality.slug === "jiu-jitsu-joao-pessoa") {
    const teacher = teachers.ewerton;
    expect(html.includes('class="section modality-teachers" id="professores"'), `${relativePath}: âncora da biografia ausente`);
    expect(html.includes(`src="..${teacher.image}"`) && html.includes(teacher.bio.imageCredit), `${relativePath}: foto ou crédito do professor ausente`);
    expect(teacher.bio.achievements.every((achievement) => html.includes(`<li>${achievement}</li>`)), `${relativePath}: lista de conquistas do professor incompleta`);
  }
  expect(schemas.some((schema) => schema['@type'] === 'BreadcrumbList'), `${relativePath}: BreadcrumbList JSON-LD ausente`);
  const faqSchema = schemas.find((schema) => schema['@type'] === 'FAQPage');
  expect(faqSchema?.mainEntity?.length === modality.faq.length, `${relativePath}: FAQPage JSON-LD fora de sincronia`);
  expect(home.includes(`href="/${modality.slug}/"`), `index.html: link para ${modality.slug} ausente`);
  if (modality.heroImage) {
    expect(html.includes('class="modality-hero has-photo"'), `${relativePath}: hero deve apresentar a foto canônica da turma`);
    expect(html.includes(`<meta property="og:image" content="${site.url}${modality.heroImage.src}" />`), `${relativePath}: OG image deve usar a foto canônica da turma`);
    expect(html.includes('<meta name="twitter:card" content="summary_large_image" />'), `${relativePath}: Twitter card deve destacar a foto da turma`);
    await access(resolve(root, modality.heroImage.src.slice(1))).catch(() => {
      failures.push(`${relativePath}: foto canônica não encontrada: ${modality.heroImage.src}`);
    });
    for (const source of modality.heroImage.srcSet.split(", ")) {
      const imagePath = source.replace(/\s+\d+w$/, "");
      await access(resolve(root, imagePath.slice(1))).catch(() => {
        failures.push(`${relativePath}: variação responsiva não encontrada: ${imagePath}`);
      });
    }
  }
  const teacherIds = modality.teacherIds ?? [];
  if (teacherIds.length) {
    expect(html.includes("modality-teachers"), `${relativePath}: professor da modalidade deve ser apresentado`);
    for (const teacherId of teacherIds) {
      expect(Boolean(teachers[teacherId]), `${relativePath}: professor ${teacherId} não existe na fonte canônica`);
      expect(html.includes(teachers[teacherId]?.name ?? ""), `${relativePath}: professor ${teacherId} ausente`);
    }
  } else {
    expect(!html.includes("modality-teachers"), `${relativePath}: não deve associar professor sem confirmação na fonte canônica`);
    expect(!/Prof\.\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/u.test(html), `${relativePath}: conteúdo não deve exibir professor sem associação canônica`);
  }

  if (modalitiesWithoutPublishedSchedule.includes(modality.slug)) {
    expect(html.includes(modality.scheduleTitle ?? "Horários ainda não disponíveis."), `${relativePath}: deve informar objetivamente que não há horários publicados`);
  }
}

const sitemap = await read("sitemap.xml");
for (const modality of modalities) {
  expect(sitemap.includes(`${site.url}/${modality.slug}/`), `sitemap.xml: ${modality.slug} ausente`);
}
expect(sitemap.includes(`${site.url}/modalidades/`), "sitemap.xml: página agregadora ausente");

const modalitiesDirectory = await read("modalidades/index.html");
const martialArtsDirectory = modalitiesDirectory.match(/<div class="modalities-directory">([\s\S]*?)<\/div><\/section>/)?.[1] ?? "";
expect((martialArtsDirectory.match(/<a(?=[^>]*href="\/[^"]+-joao-pessoa\/")[^>]*>/g) || []).length === modalities.length, "modalidades/index.html: deve manter todas as modalidades no hall");
for (const modality of modalities.filter((item) => item.heroImage)) {
  expect(modalitiesDirectory.includes(`alt="${modality.heroImage.alt}"`), `modalidades/index.html: foto de ${modality.name} deve ter texto alternativo`);
}
expect(!home.replaceAll("kickboxing-infantil-joao-pessoa", "").includes("Kickboxing Infantil"), "index.html: o nome anterior do Kickboxing Kids não deve aparecer publicamente");

const archivedTeachers = await read("_internal/professores-em-reestruturacao.md");
for (const teacherName of teachersOnHold) {
  expect(archivedTeachers.includes(teacherName), `_internal/professores-em-reestruturacao.md: informações de ${teacherName} ausentes`);
}

const publicHtmlPaths = [
  ...generalistPages,
  ...modalities.map((modality) => `${modality.slug}/index.html`),
  ...blogPosts.map((post) => `blog/${post.slug}/index.html`),
];

for (const relativePath of publicHtmlPaths) {
  const html = relativePath === "index.html" ? home : await read(relativePath);
  expect(!/Samuel Laet|profSamuelLaet/i.test(html), `${relativePath}: professor removido não deve aparecer no HTML público`);
  expect(!html.includes("Kickboxing Infantil"), `${relativePath}: o nome anterior do Kickboxing Kids não deve aparecer publicamente`);
  expect(html.includes("archivo-black-latin.woff2"), `${relativePath}: fonte crítica local deve ser pré-carregada`);
  expect(!html.includes("family=Archivo+Black"), `${relativePath}: Archivo Black não pode depender do Google Fonts`);
  expect(!html.includes('script async src="https://www.googletagmanager.com/gtag/js'), `${relativePath}: Analytics não pode bloquear o carregamento inicial`);
  expect(html.includes("script.js?v=4"), `${relativePath}: carregador adiado do Analytics deve usar script.js v4`);
  for (const teacherName of teachersOnHold) {
    expect(!html.includes(teacherName), `${relativePath}: ${teacherName} não deve aparecer no HTML público`);
  }
}

const locationSurfaces = [
  "index.html",
  ...modalities.map((modality) => `${modality.slug}/index.html`),
  "wellhub-joao-pessoa/index.html",
  "totalpass-joao-pessoa/index.html",
  "docs/instrucoes-google-perfil-empresa-ecvo.md",
];

for (const relativePath of locationSurfaces) {
  const contents = relativePath === "index.html" ? home : await read(relativePath);
  expect(contents.includes(site.address), `${relativePath}: endereço canônico ausente`);
  expect(contents.includes(site.postalCode), `${relativePath}: CEP canônico ausente`);
  expect(contents.includes(site.reference), `${relativePath}: ponto de referência ausente`);
  expect(!retiredReferencePattern.test(contents), `${relativePath}: referência comercial anterior deve ser removida`);
}

const testimonialsPage = await read("depoimentos-alunos/index.html");
const testimonialSchemas = schemaBlocks(testimonialsPage).flat();
const featuredTestimonials = testimonials.filter((testimonial) => testimonial.featured);

expect((testimonialsPage.match(/<h1[ >]/g) || []).length === 1, "depoimentos-alunos/index.html: deve ter exatamente um H1");
expect(testimonialsPage.includes('<link rel="canonical" href="https://ecvo.com.br/depoimentos-alunos/" />'), "depoimentos-alunos/index.html: canonical incorreto");
expect(testimonialsPage.includes('<meta property="og:url" content="https://ecvo.com.br/depoimentos-alunos/" />'), "depoimentos-alunos/index.html: OG URL incorreta");
expect(testimonialSchemas.some((schema) => schema['@type'] === 'WebPage'), "depoimentos-alunos/index.html: WebPage JSON-LD ausente");
expect(testimonialSchemas.some((schema) => schema['@type'] === 'BreadcrumbList'), "depoimentos-alunos/index.html: BreadcrumbList JSON-LD ausente");
expect(sitemap.includes(`${site.url}/depoimentos-alunos/`), "sitemap.xml: página de depoimentos ausente");
expect(home.includes('href="/depoimentos-alunos/"'), "index.html: link para a página de depoimentos ausente");
expect(featuredTestimonials.length > 0 && featuredTestimonials.length <= 3, "data/testimonials.mjs: selecione entre um e três destaques para a homepage");
expect((home.match(/class="testimonial-home-card/g) || []).length === featuredTestimonials.length, "index.html: destaques de depoimentos fora de sincronia");

for (const testimonial of testimonials) {
  expect(testimonialsPage.includes(`id="${testimonial.slug}"`), `depoimentos-alunos/index.html: relato de ${testimonial.name} ausente`);
  expect(testimonialsPage.includes(`src="..${testimonial.image}"`), `depoimentos-alunos/index.html: foto de ${testimonial.name} ausente`);
  await access(resolve(root, testimonial.image.slice(1))).catch(() => {
    failures.push(`foto de ${testimonial.name} não encontrada: ${testimonial.image}`);
  });
}

const graduatesPagePath = "alunos-graduados/index.html";
await access(resolve(root, graduatesPagePath)).catch(() => {
  failures.push(`${graduatesPagePath}: arquivo ausente`);
});
await access(resolve(root, "alunos-graduados.js")).catch(() => {
  failures.push("alunos-graduados.js: arquivo ausente");
});
await access(resolve(root, "assets/assinatura-digital-marcus-vinicius.png")).catch(() => {
  failures.push("assets/assinatura-digital-marcus-vinicius.png: assinatura ausente");
});
const graduatesPage = await read(graduatesPagePath);
const graduatesScript = await read("alunos-graduados.js");
const graduatesSchemas = schemaBlocks(graduatesPage).flat();
const graduatesUrl = `${site.url}/alunos-graduados/`;
const graduatesTitle = "Alunos graduados da ECVO | João Pessoa";
const graduatesDescription = "Conheça os alunos da ECVO com graduações oficialmente registradas em suas modalidades de luta e artes marciais.";

expect(graduatesPage.includes(`<title>${graduatesTitle}</title>`), `${graduatesPagePath}: title incorreto`);
expect(graduatesPage.includes(`<meta name="description" content="${graduatesDescription}" />`), `${graduatesPagePath}: description incorreta`);
expect(graduatesPage.includes(`<link rel="canonical" href="${graduatesUrl}" />`), `${graduatesPagePath}: canonical incorreto`);
expect(graduatesPage.includes(`<meta property="og:url" content="${graduatesUrl}" />`), `${graduatesPagePath}: OG URL incorreta`);
expect(graduatesPage.includes('<meta name="twitter:card"'), `${graduatesPagePath}: Twitter Card ausente`);
expect(!graduatesPage.includes("noindex"), `${graduatesPagePath}: não pode ter noindex`);
expect((graduatesPage.match(/<h1(?:\s|>)/g) || []).length === 1, `${graduatesPagePath}: deve ter exatamente um H1`);
expect(graduatesPage.includes('<h1 id="page-title">Alunos graduados da ECVO</h1>'), `${graduatesPagePath}: H1 incorreto`);
expect(graduatesPage.includes('aria-label="Caminho de navegação"'), `${graduatesPagePath}: breadcrumb visível ausente`);
expect(graduatesPage.includes('<li aria-current="page">Alunos graduados</li>'), `${graduatesPagePath}: página atual ausente do breadcrumb`);
expect(graduatesSchemas.some((schema) => schema['@type'] === 'CollectionPage' && schema.url === graduatesUrl), `${graduatesPagePath}: CollectionPage JSON-LD ausente ou incorreta`);
expect(graduatesSchemas.some((schema) => schema['@type'] === 'BreadcrumbList' && schema.itemListElement?.[1]?.item === graduatesUrl), `${graduatesPagePath}: BreadcrumbList JSON-LD ausente ou incorreta`);
expect(sitemap.includes(graduatesUrl), "sitemap.xml: página de alunos graduados ausente");
expect(home.includes('href="/alunos-graduados/"'), "index.html: link para alunos graduados ausente");
expect((graduatesPage.match(/src="\.\.\/alunos-graduados\.js\?v=2"/g) || []).length === 1, `${graduatesPagePath}: script dedicado ausente ou duplicado`);
expect(graduatesPage.includes('id="certificate-status"') && graduatesPage.includes('aria-live="polite"'), `${graduatesPagePath}: status acessível do certificado ausente`);
expect(graduatesPage.includes("<noscript>"), `${graduatesPagePath}: orientação sem JavaScript ausente`);
expect(graduatesPage.includes('aria-live="polite"'), `${graduatesPagePath}: estado de carregamento sem aria-live`);
expect(graduatesPage.includes('role="alert"'), `${graduatesPagePath}: estado de erro sem role alert`);
expect(graduatesPage.includes(">Tentar novamente</button>"), `${graduatesPagePath}: retry ausente`);
expect(graduatesPage.includes('data-track="whatsapp_click"'), `${graduatesPagePath}: evento de WhatsApp ausente`);
expect(/class="whatsapp-float"[^>]*>[\s\S]*?<svg/.test(graduatesPage), `${graduatesPagePath}: botão flutuante deve usar o ícone do WhatsApp`);

expect(graduatesScript.includes("https://app.ecvo.com.br/api/publico/alunos-graduados"), "alunos-graduados.js: endpoint público incorreto");
expect(graduatesScript.includes("fetch(API_URL"), "alunos-graduados.js: consulta fetch ausente");
expect(graduatesScript.includes("AbortController"), "alunos-graduados.js: timeout com AbortController ausente");
expect(graduatesScript.includes("response.ok"), "alunos-graduados.js: response.ok não é verificado");
expect(/credentials:\s*["']omit["']/.test(graduatesScript), "alunos-graduados.js: credenciais devem ser omitidas");
expect(!/mode:\s*["']no-cors["']/.test(graduatesScript), "alunos-graduados.js: no-cors não pode ser usado");
expect(!/credentials:\s*["']include["']/.test(graduatesScript), "alunos-graduados.js: credentials include não pode ser usado");
expect(graduatesScript.includes("document.createElement"), "alunos-graduados.js: conteúdo deve usar APIs do DOM");
expect(graduatesScript.includes("textContent"), "alunos-graduados.js: valores públicos devem usar textContent");
expect(!graduatesScript.includes("innerHTML"), "alunos-graduados.js: innerHTML não pode ser usado");
expect(graduatesScript.includes('new Intl.DateTimeFormat("pt-BR"'), "alunos-graduados.js: formatação pt-BR ausente");
expect(graduatesScript.includes('timeZone: "America/Sao_Paulo"'), "alunos-graduados.js: fuso de exibição incorreto");
expect(graduatesScript.includes("Number.isNaN(parsedDate.getTime())"), "alunos-graduados.js: data inválida não é tratada");
expect(graduatesScript.includes('url.protocol === "https:"'), "alunos-graduados.js: fotos devem aceitar somente HTTPS");
expect(graduatesScript.includes('image.loading = "lazy"'), "alunos-graduados.js: lazy loading de foto ausente");
expect(graduatesScript.includes('image.decoding = "async"'), "alunos-graduados.js: decoding assíncrono de foto ausente");
expect(graduatesScript.includes('image.crossOrigin = "anonymous"'), "alunos-graduados.js: foto não deve enviar credenciais cross-origin");
expect(graduatesScript.includes('image.addEventListener("error"'), "alunos-graduados.js: fallback de foto quebrada ausente");
expect(graduatesScript.includes('retry.addEventListener("click"'), "alunos-graduados.js: retry funcional ausente");
expect(graduatesScript.includes('button.textContent = "Baixar certificado"'), "alunos-graduados.js: download de certificado ausente");
expect(graduatesScript.includes('canvas.toBlob'), "alunos-graduados.js: certificado PNG não é gerado pelo navegador");
expect(graduatesScript.includes('download.download = certificateFilename'), "alunos-graduados.js: arquivo do certificado não recebe nome seguro");
expect(graduatesScript.includes('/assets/assinatura-digital-marcus-vinicius.png'), "alunos-graduados.js: assinatura fornecida não está integrada");
expect(graduatesScript.includes('window.gtag("event", "certificate_download"'), "alunos-graduados.js: evento de download do certificado ausente");
expect(!/certificate_download[\s\S]{0,240}(?:student\.name|athleteId)/.test(graduatesScript), "alunos-graduados.js: Analytics do certificado não pode receber nome ou ID do aluno");

const privatePublicCopyPattern = /\bCPF\b|e-?mail|telefone|inadimpl|situa[cç][aã]o\s+financeira/i;
const inventedApiPropertyPattern = /(?:\.|\[\s*["'])(?:cpf|email|telefone|situacaoFinanceira|statusFinanceiro|inadimplente|alunoId|usuarioId|graduacaoId|ranking|classificacao|titulo|professor)(?:\b|["'])/i;
expect(!privatePublicCopyPattern.test(`${graduatesPage}\n${graduatesScript}`), `${graduatesPagePath}: informação privada não pode aparecer`);
expect(!inventedApiPropertyPattern.test(graduatesScript), "alunos-graduados.js: propriedade privada ou inventada detectada");
expect(!graduatesScript.includes("ranking") && !graduatesScript.includes("classificação"), "alunos-graduados.js: página não pode criar ranking ou classificação");
expect(!graduatesScript.includes("professor") && !graduatesScript.includes("título"), "alunos-graduados.js: não pode inventar professor ou título");
expect(!graduatesScript.includes("console."), "alunos-graduados.js: detalhes técnicos não devem ser expostos no console");
expect(!await read("script.js").then((script) => script.includes("api/publico/alunos-graduados")), "script.js: consulta pública não pode ser global");

for (const relativePath of publicHtmlPaths.filter((path) => path !== graduatesPagePath)) {
  const html = relativePath === "index.html" ? home : await read(relativePath);
  expect(!html.includes("alunos-graduados.js"), `${relativePath}: não pode carregar o script de alunos graduados`);
}

const originPage = await read("historia-ecvo/index.html");
const originSchemas = schemaBlocks(originPage).flat();

expect((originPage.match(/<h1[ >]/g) || []).length === 1, "historia-ecvo/index.html: deve ter exatamente um H1");
expect(originPage.includes('<link rel="canonical" href="https://ecvo.com.br/historia-ecvo/" />'), "historia-ecvo/index.html: canonical incorreto");
expect(originPage.includes('<meta property="og:url" content="https://ecvo.com.br/historia-ecvo/" />'), "historia-ecvo/index.html: OG URL incorreta");
expect(originPage.includes('aria-label="Caminho de navegação"'), "historia-ecvo/index.html: breadcrumb visível ausente");
expect(originPage.includes('data-track="whatsapp_click"'), "historia-ecvo/index.html: evento de WhatsApp ausente");
expect(originPage.includes(originStory.mentor.name), "historia-ecvo/index.html: Marcelo Petino ausente");
expect(originPage.includes(originStory.vinicius.name), "historia-ecvo/index.html: Vinicius de Oliveira ausente");
expect((originPage.match(/<article>/g) || []).length === originStory.mentor.achievements.length, "historia-ecvo/index.html: conquistas fora de sincronia");
expect(originSchemas.some((schema) => schema['@type'] === 'AboutPage'), "historia-ecvo/index.html: AboutPage JSON-LD ausente");
expect(originSchemas.some((schema) => schema['@type'] === 'BreadcrumbList'), "historia-ecvo/index.html: BreadcrumbList JSON-LD ausente");
expect(sitemap.includes(`${site.url}/historia-ecvo/`), "sitemap.xml: página da história da ECVO ausente");
expect(home.includes('href="/historia-ecvo/"'), "index.html: link para a história da ECVO ausente");
expect((home.match(/<!-- origin:home:start -->/g) || []).length === 1, "index.html: início da chamada de origem deve ser único");
expect((home.match(/<!-- origin:home:end -->/g) || []).length === 1, "index.html: fim da chamada de origem deve ser único");

const blogIndex = await read("blog/index.html");
expect((blogIndex.match(/<h1[ >]/g) || []).length === 1, "blog/index.html: deve ter exatamente um H1");
expect(blogIndex.includes('<link rel="canonical" href="https://ecvo.com.br/blog/" />'), "blog/index.html: canonical incorreto");
expect(blogIndex.includes('"@type":"CollectionPage"'), "blog/index.html: CollectionPage JSON-LD ausente");
expect(sitemap.includes(`${site.url}/blog/`), "sitemap.xml: índice do blog ausente");
expect((home.match(/<!-- blog:home:start -->/g) || []).length === 1, "index.html: início da chamada do blog deve ser único");
expect((home.match(/<!-- blog:home:end -->/g) || []).length === 1, "index.html: fim da chamada do blog deve ser único");
expect(home.includes(`href="/blog/${featuredBlogPost.slug}/"`), "index.html: conteúdo em destaque do blog ausente");

for (const post of blogPosts) {
  const relativePath = `blog/${post.slug}/index.html`;
  const html = await read(relativePath);
  const url = `${site.url}/blog/${post.slug}/`;
  const schemas = schemaBlocks(html).flat();

  expect((html.match(/<h1[ >]/g) || []).length === 1, `${relativePath}: deve ter exatamente um H1`);
  expect(html.includes(`<title>${post.title} | ECVO</title>`), `${relativePath}: title incorreto`);
  expect(html.includes(`<link rel="canonical" href="${url}" />`), `${relativePath}: canonical incorreto`);
  expect(html.includes('<meta property="og:type" content="article" />'), `${relativePath}: OG type deve ser article`);
  expect(schemas.some((schema) => schema['@type'] === 'BlogPosting'), `${relativePath}: BlogPosting JSON-LD ausente`);
  expect(schemas.some((schema) => schema['@type'] === 'BreadcrumbList'), `${relativePath}: BreadcrumbList JSON-LD ausente`);
  expect(post.references.every((reference) => html.includes(reference.url)), `${relativePath}: referências científicas incompletas`);
  expect(blogIndex.includes(`href="/blog/${post.slug}/"`), `blog/index.html: link para ${post.slug} ausente`);
  expect(sitemap.includes(url), `sitemap.xml: ${post.slug} ausente`);
  await access(resolve(root, post.image.webp.slice(1))).catch(() => failures.push(`${relativePath}: imagem WebP ausente`));
  await access(resolve(root, post.image.social.slice(1))).catch(() => failures.push(`${relativePath}: imagem social ausente`));
}

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Validação concluída: ${modalities.length} páginas de modalidades, ${testimonials.length} depoimentos, ${blogPosts.length} conteúdo de blog, história da ECVO, schemas, CTAs e sitemap consistentes.`);
}
