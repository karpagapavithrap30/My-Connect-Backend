require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Organization = require('../models/Organization');
const Branch = require('../models/Branch');

const ORGANIZATION = {
  name: 'MY CONNECT Enterprise',
  code: 'MYCONN',
  domain: 'myconnect.io',
};

const BRANCHES = [
  {
    name: 'Mumbai HQ',
    code: 'MUM',
    city: 'Mumbai',
    state: 'Maharashtra',
    extensionPrefix: '10',
  },
  {
    name: 'Bengaluru Tech Hub',
    code: 'BLR',
    city: 'Bengaluru',
    state: 'Karnataka',
    extensionPrefix: '20',
  },
  {
    name: 'Delhi NCR Hub',
    code: 'DEL',
    city: 'Gurugram',
    state: 'Haryana',
    extensionPrefix: '30',
  },
];

const bootstrapOrganization = async () => {
  await connectDB();

  try {
    let organization = await Organization.findOne({ code: ORGANIZATION.code });
    const existingBranches = await Branch.find({
      code: { $in: BRANCHES.map((branch) => branch.code) },
    }).select('code organizationId isActive');

    if (!organization && existingBranches.length > 0) {
      throw new Error('A default branch code is already assigned to another organization.');
    }
    if (organization && !organization.isActive) {
      throw new Error('The MYCONN organization exists but is inactive; review it before bootstrapping.');
    }
    if (
      organization &&
      existingBranches.some(
        (branch) =>
          branch.organizationId.toString() !== organization._id.toString() || !branch.isActive
      )
    ) {
      throw new Error('A default branch exists under another organization or is inactive; review it before bootstrapping.');
    }

    if (!organization) {
      organization = await Organization.create(ORGANIZATION);
    }

    const existingCodes = new Set(existingBranches.map((branch) => branch.code));
    const missingBranches = BRANCHES
      .filter((branch) => !existingCodes.has(branch.code))
      .map((branch) => ({ ...branch, organizationId: organization._id }));

    if (missingBranches.length > 0) {
      await Branch.insertMany(missingBranches);
    }

    console.log(
      `Bootstrap complete: ${organization.name}; created ${missingBranches.length} missing branch(es).`
    );
  } finally {
    await mongoose.connection.close();
  }
};

bootstrapOrganization().catch((error) => {
  console.error('Organization bootstrap failed:', error.message);
  process.exitCode = 1;
});
