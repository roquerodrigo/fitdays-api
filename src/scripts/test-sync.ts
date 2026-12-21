import { writeFile } from 'node:fs/promises';

import { FitDaysClient } from '../client/fitdays-client.js';

const OUTPUT_PATH = 'sync-response.json';

const main = async (): Promise<void> => {
  process.loadEnvFile('.env');
  const email = process.env.FITDAYS_EMAIL;
  const password = process.env.FITDAYS_PASSWORD;
  if (!email || !password) {
    console.error('Missing FITDAYS_EMAIL or FITDAYS_PASSWORD in .env');
    process.exit(1);
  }

  const client = new FitDaysClient({ region: 'us' });
  console.log('→ login as', email, '(this signs the FitDays app out)');
  const session = await client.login(email, password);
  console.log('  accountId:', session.accountId);

  const account = await client.getAccountInfo();
  const users = await client.listAccountUsers();
  const devices = await client.listDevices();
  const heights = await client.listAllHeightRecords();
  const weights = await client.listAllWeightRecords({ includeBodyComposition: true });

  await writeFile(
    OUTPUT_PATH,
    JSON.stringify(
      {
        account,
        devices,
        heights,
        users,
        weights,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log();
  console.log('=== Sync summary ===');
  console.log('  users  ', users.length);
  console.log('  devices', devices.length);
  console.log('  heights', heights.length);
  console.log('  weights', weights.length);
  const latest = weights.at(0);
  if (latest) {
    console.log('  latest ', new Date(latest.dataAt * 1000).toISOString(), `${latest.weight} kg`);
  }
  console.log();
  console.log('saved to:', OUTPUT_PATH);
};

await main();
