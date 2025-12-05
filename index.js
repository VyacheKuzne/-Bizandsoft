const axios = require("axios");

const ACCESS_TOKEN =
  "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsImp0aSI6IjJiNGYxMGUwYmQxN2VkYjYyMzA4MDU0ZjMzOTY4MGFlOWUzODAwODlkZDZkYmExN2MzZjE2YjZmYTE3ZTE0ODMxMDA5ZWZmMDczMTM5NWZhIn0.eyJhdWQiOiI5OTVkZWU5ZC1lZTM3LTRiNzktYjllMy04Yjg2NjY2YjUxMGEiLCJqdGkiOiIyYjRmMTBlMGJkMTdlZGI2MjMwODA1NGYzMzk2ODBhZTllMzgwMDg5ZGQ2ZGJhMTdjM2YxNmI2ZmExN2UxNDgzMTAwOWVmZjA3MzEzOTVmYSIsImlhdCI6MTc2NDg2NTA2NiwibmJmIjoxNzY0ODY1MDY2LCJleHAiOjE3NjY4ODAwMDAsInN1YiI6IjEzMjgyNzM0IiwiZ3JhbnRfdHlwZSI6IiIsImFjY291bnRfaWQiOjMyNzk1MTYyLCJiYXNlX2RvbWFpbiI6ImFtb2NybS5ydSIsInZlcnNpb24iOjIsInNjb3BlcyI6WyJjcm0iLCJmaWxlcyIsImZpbGVzX2RlbGV0ZSIsIm5vdGlmaWNhdGlvbnMiLCJwdXNoX25vdGlmaWNhdGlvbnMiXSwiaGFzaF91dWlkIjoiYTZmZTU4NjEtZDdmNy00MDZlLWIyNmQtNDlkNDJkM2MzNjY1IiwidXNlcl9mbGFncyI6MCwiYXBpX2RvbWFpbiI6ImFwaS1iLmFtb2NybS5ydSJ9.LrfsGbHrQlCsNzaZdRgy8M38s7036-ogLnxsd1UeNWqiBkU_HnYP1wlsGYvQdf_zVBWmZ0gMdF5ZOZHfwCjk0gSRN8ghg1JPVaEbbd94MFu5A2aZ4LmnFG2kWhnucBLvsKNisPxa7063-o17NzGf8afAzXzWfenXL-nZ57peOhvZc3YZYV1cfFhrWtwtbzPUlmfDt1dNKQcNzu2Y1f1vlvhogAhhfxCZXnCjFpaN1gkAmIN_n_QRdjLQWBC3LcFI3HKUH3hmDzn8FwHaKD9n6Vuzv6KvbNRX23lkx4V4OBe8LiG8DmxsFQNlLjAzTl1FxCPGoHm5wZLPY_MzSxKJBg";

const CONFIG = {
  DOMAIN: "vaceslavk70",
  CONTACTS_TO_CHECK: 100,
  MAX_CONTACTS_TO_CHECK: 500,
};

// извлекаем почту
function extractEmails(contact) {
  const emails = [];

  if (contact.custom_fields_values) {
    const emailFields = contact.custom_fields_values.filter(
      (field) =>
        field.field_code === "EMAIL" ||
        field.field_name?.toLowerCase().includes("email")
    );

    // Извлекаем значения
    emailFields.forEach((field) => {
      if (field.values) {
        field.values.forEach((value) => {
          if (value.value && value.value.trim()) {
            const email = value.value.trim().toLowerCase();
            if (email.includes("@")) {
              emails.push(email);
            }
          }
        });
      }
    });
  }

  return [...new Set(emails)]; // Убираем дубликаты
}
// извлекаем phone
function extractPhones(contact) {
  const phones = [];

  if (contact.custom_fields_values) {
    // Ищем поля с телефонами
    const phoneFields = contact.custom_fields_values.filter(
      (field) =>
        field.field_code === "PHONE" ||
        field.field_name?.toLowerCase().includes("phone")
    );

    // Извлекаем и нормализуем номера
    phoneFields.forEach((field) => {
      if (field.values) {
        field.values.forEach((value) => {
          if (value.value && value.value.trim()) {
            // Оставляем только цифры
            const cleanPhone = value.value.replace(/\D/g, "");

            // Проверяем валидность
            if (cleanPhone.length >= 10 && !/^0+$/.test(cleanPhone)) {
              phones.push(cleanPhone);
            }
          }
        });
      }
    });
  }

  return [...new Set(phones)]; // Убираем дубликаты
}

function findDuplicates(contacts) {
  // Карты для быстрого поиска
  const emailMap = new Map();
  const phoneMap = new Map();
  const contactInfo = new Map();

  // Собираем данные из контактов
  contacts.forEach((contact) => {
    const contactId = contact.id;
    const contactName = contact.name || `Без имени (ID: ${contactId})`;

    const emails = extractEmails(contact);
    const phones = extractPhones(contact);

    // Сохраняем информацию
    contactInfo.set(contactId, {
      id: contactId,
      name: contactName,
      emails: emails,
      phones: phones,
      url: `https://${CONFIG.DOMAIN}.amocrm.ru/contacts/detail/${contactId}`,
    });

    // Добавляем в карты
    emails.forEach((email) => {
      if (!emailMap.has(email)) emailMap.set(email, []);
      if (!emailMap.get(email).includes(contactId)) {
        emailMap.get(email).push(contactId);
      }
    });

    phones.forEach((phone) => {
      if (!phoneMap.has(phone)) phoneMap.set(phone, []);
      if (!phoneMap.get(phone).includes(contactId)) {
        phoneMap.get(phone).push(contactId);
      }
    });
  });

  console.log(`   Проверено контактов: ${contacts.length}`);
  console.log(`   Найдено уникальных email: ${emailMap.size}`);
  console.log(`   Найдено уникальных телефонов: ${phoneMap.size}`);

  // Ищем дубликаты
  const allDuplicates = [];
  const processedContacts = new Set();

  // 1. Ищем дубли по email
  for (const [email, contactIds] of emailMap.entries()) {
    if (contactIds.length > 1) {
      for (let i = 0; i < contactIds.length; i++) {
        const contactId = contactIds[i];

        if (!processedContacts.has(contactId)) {
          const duplicateGroups = [];
          const contact = contactInfo.get(contactId);

          // Дубли по email
          const emailDuplicates = contactIds.filter((id) => id !== contactId);
          if (emailDuplicates.length > 0) {
            duplicateGroups.push({
              type: "email",
              value: email,
              duplicateIds: emailDuplicates,
            });
          }

          // Дубли по телефону для этого контакта
          for (const phone of contact.phones) {
            const phoneContacts = phoneMap.get(phone) || [];
            const phoneDuplicates = phoneContacts.filter(
              (id) => id !== contactId
            );

            if (phoneDuplicates.length > 0) {
              duplicateGroups.push({
                type: "phone",
                duplicateIds: phoneDuplicates,
              });
            }
          }

          if (duplicateGroups.length > 0) {
            allDuplicates.push({
              mainContact: contact,
              duplicateGroups: duplicateGroups,
              totalDuplicates: duplicateGroups.reduce(
                (sum, group) => sum + group.duplicateIds.length,
                0
              ),
            });

            processedContacts.add(contactId);
          }
        }
      }
    }
  }


  for (const [phone, contactIds] of phoneMap.entries()) {
    if (contactIds.length > 1) {
      for (let i = 0; i < contactIds.length; i++) {
        const contactId = contactIds[i];

        if (!processedContacts.has(contactId)) {
          const contact = contactInfo.get(contactId);
          const phoneDuplicates = contactIds.filter((id) => id !== contactId);

          if (phoneDuplicates.length > 0) {
            allDuplicates.push({
              mainContact: contact,
              duplicateGroups: [
                {
                  type: "phone",
                  duplicateIds: phoneDuplicates,
                },
              ],
              totalDuplicates: phoneDuplicates.length,
            });

            processedContacts.add(contactId);
          }
        }
      }
    }
  }

  allDuplicates.sort((a, b) => b.totalDuplicates - a.totalDuplicates);

  return {
    totalContacts: contacts.length,
    uniqueEmails: emailMap.size,
    uniquePhones: phoneMap.size,
    duplicateContacts: allDuplicates.length,
    allDuplicates: allDuplicates,
    contactInfo: contactInfo,
    limitExceeded:
      contacts.length < CONFIG.MAX_CONTACTS_TO_CHECK ? false : true,
  };
}

function printResults(duplicates) {
  console.log(`   Проверено контактов: ${duplicates.totalContacts}`);
  console.log(`   Контактов с дубликатами: ${duplicates.duplicateContacts}`);

  console.log("\n" + "=".repeat(70));
}

async function loadContacts() {
  let allContacts = [];
  let page = 1;
  let hasMore = true;
  let totalLoaded = 0;

  try {
    while (hasMore && totalLoaded < CONFIG.MAX_CONTACTS_TO_CHECK) {
      console.log(`   Страница ${page}...`);

      // Рассчитываем сколько контактов нужно загрузить на этой странице
      const remaining = CONFIG.MAX_CONTACTS_TO_CHECK - totalLoaded;
      const limitThisPage = Math.min(CONFIG.CONTACTS_TO_CHECK, remaining);

      const response = await axios.get(
        `https://${CONFIG.DOMAIN}.amocrm.ru/api/v4/contacts`,
        {
          headers: {
            Authorization: `Bearer ${ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          params: {
            limit: limitThisPage,
            page: page,
            with: "custom_fields",
          },
        }
      );

      const contacts = response.data._embedded?.contacts || [];

      if (contacts.length > 0) {
        allContacts = [...allContacts, ...contacts];
        totalLoaded += contacts.length;
        console.log(`   Загружено: ${contacts.length} контактов`);
        console.log(
          `   Всего загружено: ${totalLoaded}/${CONFIG.MAX_CONTACTS_TO_CHECK}`
        );

        // Проверяем лимиты
        if (contacts.length < limitThisPage) {
          console.log("Последняя страница");
          hasMore = false;
        } else if (totalLoaded >= CONFIG.MAX_CONTACTS_TO_CHECK) {
          console.log(
            `Достигнут лимит ${CONFIG.MAX_CONTACTS_TO_CHECK} контактов`
          );
          hasMore = false;
        } else {
          page++;
        }
      } else {
        console.log("Больше контактов нет");
        hasMore = false;
      }
    }

    console.log(`\n✅ Всего загружено контактов: ${allContacts.length}`);

    return allContacts;
  } catch (error) {
    console.error("❌ Ошибка загрузки:", error.response?.data || error.message);
    return [];
  }
}

async function main() {
  console.log("🔍 Поиск дубликатов контактов в AmoCRM");
  console.log("=".repeat(50));
  console.log(`Домен: ${CONFIG.DOMAIN}.amocrm.ru`);
  console.log(`Лимит проверки: ${CONFIG.MAX_CONTACTS_TO_CHECK} контактов`);
  console.log("=".repeat(50));

  const contacts = await loadContacts();

  if (contacts.length === 0) {
    console.log("❌ Контакты не найдены");
    return;
  }

  const duplicates = findDuplicates(contacts);

  printResults(duplicates);
}

main();
