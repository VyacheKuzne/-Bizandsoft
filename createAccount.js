const axios = require("axios");
const ACCESS_TOKEN =
  "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsImp0aSI6ImI5MTY4MTY1MGRiOThiNjAyZDI3NTRhMjJjOTExYzAxZWQzZTQxZmZjZGIyOTc0MzIwNzk5MzI1MGQ4N2U5YWFkOGFjM2NmMDgzOTQ4NGRhIn0.eyJhdWQiOiI2OGFmNTg1OC04OGFkLTQwNDQtOWNlYy1mYjdkY2U4NzJhMTkiLCJqdGkiOiJiOTE2ODE2NTBkYjk4YjYwMmQyNzU0YTIyYzkxMWMwMWVkM2U0MWZmY2RiMjk3NDMyMDc5OTMyNTBkODdlOWFhZDhhYzNjZjA4Mzk0ODRkYSIsImlhdCI6MTc2NDgzNzI5NiwibmJmIjoxNzY0ODM3Mjk2LCJleHAiOjE3NjcxMzkyMDAsInN1YiI6IjEzMjgyNzM0IiwiZ3JhbnRfdHlwZSI6IiIsImFjY291bnRfaWQiOjMyNzk2MTI2LCJiYXNlX2RvbWFpbiI6ImFtb2NybS5ydSIsInZlcnNpb24iOjIsInNjb3BlcyI6WyJjcm0iLCJmaWxlcyIsImZpbGVzX2RlbGV0ZSIsIm5vdGlmaWNhdGlvbnMiLCJwdXNoX25vdGlmaWNhdGlvbnMiXSwiaGFzaF91dWlkIjoiZDViZjRjNDQtMmZkMS00MjNkLWExZWEtNDU2NjI0MWRiMWJjIiwidXNlcl9mbGFncyI6MCwiYXBpX2RvbWFpbiI6ImFwaS1iLmFtb2NybS5ydSJ9.cckOU70H68DJ4fhObdZWmsYDpUO7Cv-wjmoN2r957xDvix4mWu3BkPdi7njJzWZlzU4CaNChlstezalGnhnxhhAJFTBPadwJ0RhJZZTzmgJo1F54eJ1Nzj1CzK-0w6yliG43E_eTJDwXb_paDdcKmxRkznY7--s6Xe3gRkztD0TveAmckzHCA0LxBGh1E5ujR0eTkJjoJQaSEypMMTCZes1VE5wekHV3fVG0KCTLjoWcMHEO-WYPf6Bji7g4mDrJoFPqohiIN4ZNtGxAJ6oQd4wPSxzHHpCOjE2bTOrg544Vma5jIq97yrCFCLBup-gSh38Mjh31zFHw_FxGZ0StYA";

const CONFIG = {
  DOMAIN: "vaceslavk700",
  CONTACTS_TO_CREATE: 10000,
  REQUESTS_PER_SECOND: 6,
  BATCH_SIZE: 6, // Параллельных запросов за раз
  BATCH_DELAY: 334,
  MAX_RETRIES: 2,
};

// Лимит для контроля скорости

// создание данных контактов с дубликатами
function generateContactData(contactNumber) {
  // Генерация телефона
  const genPhone = () =>
    "8" +
    Array.from({ length: 10 }, () => Math.floor(Math.random() * 3)).join("");

  // Генерация email
  const genEmail = (domain) =>
    Math.random().toString(3).slice(2, 4) + contactNumber + "@" + domain;

  return {
    name: `Контакт ${contactNumber}`,
    phones: [genPhone(), genPhone()],
    emails: [genEmail("gmail.com"), genEmail("mail.ru")],
  };
}

// Создание одного контакта
async function createSingleContact(contactNumber, retryCount = 0) {
  const contactData = generateContactData(contactNumber);
  try {
    const requestData = {
      name: contactData.name,
      custom_fields_values: [
        // Два телефона
        {
          field_code: "PHONE",
          values: [
            { value: contactData.phones[0], enum_code: "WORK" },
            { value: contactData.phones[1], enum_code: "MOB" },
          ],
        },
        // Два email
        {
          field_code: "EMAIL",
          values: [
            { value: contactData.emails[0], enum_code: "WORK" },
            { value: contactData.emails[1], enum_code: "PRIV" },
          ],
        },
      ],
    };
    // отправляем созданный контакт
    const response = await axios.post(
      `https://${CONFIG.DOMAIN}.amocrm.ru/api/v4/contacts`,
      [requestData],
      {
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        timeout: 10000,
      }
    );
    console.log("Текущий контакт для создания", contactNumber);
    return { success: true };
  } catch (error) {
    // Повторная попытка
    if (retryCount < CONFIG.MAX_RETRIES) {
      const delay = 1000 * (retryCount + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return createSingleContact(contactNumber, retryCount + 1);
    }

    return { success: false };
  }
}

// Создание батча контактов (параллельно)
async function createBatch(startIndex, batchSize) {
  const batchPromises = [];

  for (let i = 0; i < batchSize; i++) {
    const contactNumber = startIndex + i;
    if (contactNumber > CONFIG.CONTACTS_TO_CREATE) break;

    batchPromises.push(createSingleContact(contactNumber));
  }

  const results = await Promise.allSettled(batchPromises);

  // Обработка результатов
  let batchSuccess = 0;
  let batchFail = 0;

  results.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value.success) {
      batchSuccess++;
    } else {
      batchFail++;
    }
  });

  return { success: batchSuccess, fail: batchFail };
}

// Основная функция
async function main() {
  let successCount = 0;
  let failCount = 0;
  const totalBatches = Math.ceil(CONFIG.CONTACTS_TO_CREATE / CONFIG.BATCH_SIZE);

  // Обрабатываем контакты батчами
  for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
    const startIndex = batchNum * CONFIG.BATCH_SIZE + 1;
    const batchSize = Math.min(
      CONFIG.BATCH_SIZE,
      CONFIG.CONTACTS_TO_CREATE - (startIndex - 1)
    );

    const batchResult = await createBatch(startIndex, batchSize);
    successCount += batchResult.success;
    failCount += batchResult.fail;

    // Задержка между батчами
    if (batchNum < totalBatches - 1) {
      await new Promise((resolve) => setTimeout(resolve, CONFIG.BATCH_DELAY));
    }
  }
}

// Запуск
main();
