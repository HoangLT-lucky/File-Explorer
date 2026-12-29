'use strict';
export const validateSystemInventory = validate10;
const schema11 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'SystemInventoryView',
  oneOf: [
    {
      type: 'object',
      properties: {
        data: { $ref: '#/definitions/ApplicationInventory' },
        kind: { type: 'string', const: 'applications' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { $ref: '#/definitions/ResourceSample' },
        kind: { type: 'string', const: 'resources' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { $ref: '#/definitions/ProcessInventory' },
        kind: { type: 'string', const: 'processes' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { $ref: '#/definitions/ApplicationSize' },
        kind: { type: 'string', const: 'applicationSize' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { $ref: '#/definitions/UninstallReview' },
        kind: { type: 'string', const: 'uninstallReview' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { type: 'boolean' },
        kind: { type: 'string', const: 'nativeUninstall' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { type: 'boolean' },
        kind: { type: 'string', const: 'openStorageSettings' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { type: 'boolean' },
        kind: { type: 'string', const: 'openSnapshotTools' },
      },
      required: ['kind', 'data'],
    },
    {
      type: 'object',
      properties: {
        data: { type: 'boolean' },
        kind: { type: 'string', const: 'openBackupSettings' },
      },
      required: ['kind', 'data'],
    },
  ],
  definitions: {
    ApplicationInventory: {
      type: 'object',
      properties: {
        applications: {
          type: 'array',
          items: { $ref: '#/definitions/InstalledApplication' },
        },
        complete: { type: 'boolean' },
        supported: { type: 'boolean' },
      },
      additionalProperties: false,
      required: ['supported', 'complete', 'applications'],
    },
    ApplicationSize: {
      type: 'object',
      properties: {
        complete: { type: 'boolean' },
        files: { type: 'integer', format: 'uint64', minimum: 0 },
        logicalBytes: { type: 'string' },
      },
      additionalProperties: false,
      required: ['logicalBytes', 'files', 'complete'],
    },
    DiskDeviceRate: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        readBytesPerSecond: { type: ['string', 'null'] },
        writeBytesPerSecond: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: ['id', 'name'],
    },
    InstalledApplication: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        location: { type: 'string' },
        name: { type: 'string' },
        scope: { type: 'string' },
      },
      additionalProperties: false,
      required: ['key', 'name', 'location', 'scope'],
    },
    MemoryPressure: { type: 'string', enum: ['normal', 'warning', 'critical'] },
    ProcessInventory: {
      type: 'object',
      properties: {
        complete: { type: 'boolean' },
        processes: {
          type: 'array',
          items: { $ref: '#/definitions/ProcessSample' },
        },
        supported: { type: 'boolean' },
        unavailable: { type: 'integer', format: 'uint32', minimum: 0 },
      },
      additionalProperties: false,
      required: ['supported', 'complete', 'unavailable', 'processes'],
    },
    ProcessSample: {
      type: 'object',
      properties: {
        appKey: { type: ['string', 'null'] },
        appName: { type: ['string', 'null'] },
        cpuPercent: { type: ['number', 'null'], format: 'double' },
        instanceId: {
          description:
            'Local, opaque instance identity; never follow a reused PID.',
          type: ['string', 'null'],
        },
        name: { type: 'string' },
        pid: { type: 'integer', format: 'uint32', minimum: 0 },
        readBytesPerSecond: { type: ['string', 'null'] },
        residentBytes: { type: ['string', 'null'] },
        writeBytesPerSecond: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: ['pid', 'name'],
    },
    ResourceSample: {
      type: 'object',
      properties: {
        batteryCharging: { type: ['boolean', 'null'] },
        batteryPercent: { type: ['number', 'null'], format: 'double' },
        batteryPresent: { type: ['boolean', 'null'] },
        corePercent: {
          type: ['array', 'null'],
          items: { type: ['number', 'null'], format: 'double' },
        },
        cpuPercent: { type: ['number', 'null'], format: 'double' },
        diskDevices: {
          type: ['array', 'null'],
          items: { $ref: '#/definitions/DiskDeviceRate' },
        },
        gpuPercent: { type: ['number', 'null'], format: 'double' },
        memoryActive: { type: ['string', 'null'] },
        memoryAvailable: { type: ['string', 'null'] },
        memoryCompressed: { type: ['string', 'null'] },
        memoryFree: { type: ['string', 'null'] },
        memoryInactive: { type: ['string', 'null'] },
        memoryPressure: {
          anyOf: [{ $ref: '#/definitions/MemoryPressure' }, { type: 'null' }],
        },
        memoryTotal: { type: ['string', 'null'] },
        memoryWired: { type: ['string', 'null'] },
        networkInterfaceCount: {
          type: ['integer', 'null'],
          format: 'uint32',
          minimum: 0,
        },
        networkReceiveBytesPerSecond: { type: ['string', 'null'] },
        networkSendBytesPerSecond: { type: ['string', 'null'] },
        onAcPower: { type: ['boolean', 'null'] },
        swapTotal: { type: ['string', 'null'] },
        swapUsed: { type: ['string', 'null'] },
        thermalState: {
          anyOf: [{ $ref: '#/definitions/ThermalState' }, { type: 'null' }],
        },
      },
      additionalProperties: false,
    },
    ThermalState: {
      type: 'string',
      enum: ['nominal', 'fair', 'serious', 'critical'],
    },
    UninstallReview: {
      type: 'object',
      properties: {
        complete: { type: 'boolean' },
        supportFolders: { type: 'array', items: { type: 'string' } },
      },
      additionalProperties: false,
      required: ['supportFolders', 'complete'],
    },
  },
};
const schema20 = {
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    files: { type: 'integer', format: 'uint64', minimum: 0 },
    logicalBytes: { type: 'string' },
  },
  additionalProperties: false,
  required: ['logicalBytes', 'files', 'complete'],
};
const schema21 = {
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    supportFolders: { type: 'array', items: { type: 'string' } },
  },
  additionalProperties: false,
  required: ['supportFolders', 'complete'],
};
const schema12 = {
  type: 'object',
  properties: {
    applications: {
      type: 'array',
      items: { $ref: '#/definitions/InstalledApplication' },
    },
    complete: { type: 'boolean' },
    supported: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['supported', 'complete', 'applications'],
};
const schema13 = {
  type: 'object',
  properties: {
    key: { type: 'string' },
    location: { type: 'string' },
    name: { type: 'string' },
    scope: { type: 'string' },
  },
  additionalProperties: false,
  required: ['key', 'name', 'location', 'scope'],
};
function validate11(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.supported === undefined && (missing0 = 'supported')) ||
        (data.complete === undefined && (missing0 = 'complete')) ||
        (data.applications === undefined && (missing0 = 'applications'))
      ) {
        validate11.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'applications' ||
            key0 === 'complete' ||
            key0 === 'supported'
          )) {
            validate11.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.applications !== undefined) {
            let data0 = data.applications;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  let data1 = data0[i0];
                  const _errs4 = errors;
                  const _errs5 = errors;
                  if (errors === _errs5) {
                    if (
                      data1 &&
                      typeof data1 == 'object' &&
                      !Array.isArray(data1)
                    ) {
                      let missing1;
                      if (
                        (data1.key === undefined && (missing1 = 'key')) ||
                        (data1.name === undefined && (missing1 = 'name')) ||
                        (data1.location === undefined &&
                          (missing1 = 'location')) ||
                        (data1.scope === undefined && (missing1 = 'scope'))
                      ) {
                        validate11.errors = [
                          {
                            instancePath: instancePath + '/applications/' + i0,
                            schemaPath:
                              '#/definitions/InstalledApplication/required',
                            keyword: 'required',
                            params: { missingProperty: missing1 },
                            message:
                              "must have required property '" + missing1 + "'",
                          },
                        ];
                        return false;
                      } else {
                        const _errs7 = errors;
                        for (const key1 in data1) {
                          if (!(
                            key1 === 'key' ||
                            key1 === 'location' ||
                            key1 === 'name' ||
                            key1 === 'scope'
                          )) {
                            validate11.errors = [
                              {
                                instancePath:
                                  instancePath + '/applications/' + i0,
                                schemaPath:
                                  '#/definitions/InstalledApplication/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key1 },
                                message: 'must NOT have additional properties',
                              },
                            ];
                            return false;
                            break;
                          }
                        }
                        if (_errs7 === errors) {
                          if (data1.key !== undefined) {
                            const _errs8 = errors;
                            if (typeof data1.key !== 'string') {
                              validate11.errors = [
                                {
                                  instancePath:
                                    instancePath +
                                    '/applications/' +
                                    i0 +
                                    '/key',
                                  schemaPath:
                                    '#/definitions/InstalledApplication/properties/key/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid3 = _errs8 === errors;
                          } else {
                            var valid3 = true;
                          }
                          if (valid3) {
                            if (data1.location !== undefined) {
                              const _errs10 = errors;
                              if (typeof data1.location !== 'string') {
                                validate11.errors = [
                                  {
                                    instancePath:
                                      instancePath +
                                      '/applications/' +
                                      i0 +
                                      '/location',
                                    schemaPath:
                                      '#/definitions/InstalledApplication/properties/location/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid3 = _errs10 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data1.name !== undefined) {
                                const _errs12 = errors;
                                if (typeof data1.name !== 'string') {
                                  validate11.errors = [
                                    {
                                      instancePath:
                                        instancePath +
                                        '/applications/' +
                                        i0 +
                                        '/name',
                                      schemaPath:
                                        '#/definitions/InstalledApplication/properties/name/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    },
                                  ];
                                  return false;
                                }
                                var valid3 = _errs12 === errors;
                              } else {
                                var valid3 = true;
                              }
                              if (valid3) {
                                if (data1.scope !== undefined) {
                                  const _errs14 = errors;
                                  if (typeof data1.scope !== 'string') {
                                    validate11.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/applications/' +
                                          i0 +
                                          '/scope',
                                        schemaPath:
                                          '#/definitions/InstalledApplication/properties/scope/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid3 = _errs14 === errors;
                                } else {
                                  var valid3 = true;
                                }
                              }
                            }
                          }
                        }
                      }
                    } else {
                      validate11.errors = [
                        {
                          instancePath: instancePath + '/applications/' + i0,
                          schemaPath: '#/definitions/InstalledApplication/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate11.errors = [
                  {
                    instancePath: instancePath + '/applications',
                    schemaPath: '#/properties/applications/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.complete !== undefined) {
              const _errs16 = errors;
              if (typeof data.complete !== 'boolean') {
                validate11.errors = [
                  {
                    instancePath: instancePath + '/complete',
                    schemaPath: '#/properties/complete/type',
                    keyword: 'type',
                    params: { type: 'boolean' },
                    message: 'must be boolean',
                  },
                ];
                return false;
              }
              var valid0 = _errs16 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.supported !== undefined) {
                const _errs18 = errors;
                if (typeof data.supported !== 'boolean') {
                  validate11.errors = [
                    {
                      instancePath: instancePath + '/supported',
                      schemaPath: '#/properties/supported/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs18 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate11.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate11.errors = vErrors;
  return errors === 0;
}
const schema14 = {
  type: 'object',
  properties: {
    batteryCharging: { type: ['boolean', 'null'] },
    batteryPercent: { type: ['number', 'null'], format: 'double' },
    batteryPresent: { type: ['boolean', 'null'] },
    corePercent: {
      type: ['array', 'null'],
      items: { type: ['number', 'null'], format: 'double' },
    },
    cpuPercent: { type: ['number', 'null'], format: 'double' },
    diskDevices: {
      type: ['array', 'null'],
      items: { $ref: '#/definitions/DiskDeviceRate' },
    },
    gpuPercent: { type: ['number', 'null'], format: 'double' },
    memoryActive: { type: ['string', 'null'] },
    memoryAvailable: { type: ['string', 'null'] },
    memoryCompressed: { type: ['string', 'null'] },
    memoryFree: { type: ['string', 'null'] },
    memoryInactive: { type: ['string', 'null'] },
    memoryPressure: {
      anyOf: [{ $ref: '#/definitions/MemoryPressure' }, { type: 'null' }],
    },
    memoryTotal: { type: ['string', 'null'] },
    memoryWired: { type: ['string', 'null'] },
    networkInterfaceCount: {
      type: ['integer', 'null'],
      format: 'uint32',
      minimum: 0,
    },
    networkReceiveBytesPerSecond: { type: ['string', 'null'] },
    networkSendBytesPerSecond: { type: ['string', 'null'] },
    onAcPower: { type: ['boolean', 'null'] },
    swapTotal: { type: ['string', 'null'] },
    swapUsed: { type: ['string', 'null'] },
    thermalState: {
      anyOf: [{ $ref: '#/definitions/ThermalState' }, { type: 'null' }],
    },
  },
  additionalProperties: false,
};
const schema15 = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    readBytesPerSecond: { type: ['string', 'null'] },
    writeBytesPerSecond: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: ['id', 'name'],
};
const schema16 = { type: 'string', enum: ['normal', 'warning', 'critical'] };
const schema17 = {
  type: 'string',
  enum: ['nominal', 'fair', 'serious', 'critical'],
};
const func2 = Object.prototype.hasOwnProperty;
function validate13(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!func2.call(schema14.properties, key0)) {
          validate13.errors = [
            {
              instancePath,
              schemaPath: '#/additionalProperties',
              keyword: 'additionalProperties',
              params: { additionalProperty: key0 },
              message: 'must NOT have additional properties',
            },
          ];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.batteryCharging !== undefined) {
          let data0 = data.batteryCharging;
          const _errs2 = errors;
          if (typeof data0 !== 'boolean' && data0 !== null) {
            validate13.errors = [
              {
                instancePath: instancePath + '/batteryCharging',
                schemaPath: '#/properties/batteryCharging/type',
                keyword: 'type',
                params: { type: schema14.properties.batteryCharging.type },
                message: 'must be boolean,null',
              },
            ];
            return false;
          }
          var valid0 = _errs2 === errors;
        } else {
          var valid0 = true;
        }
        if (valid0) {
          if (data.batteryPercent !== undefined) {
            let data1 = data.batteryPercent;
            const _errs4 = errors;
            if (!(typeof data1 == 'number') && data1 !== null) {
              validate13.errors = [
                {
                  instancePath: instancePath + '/batteryPercent',
                  schemaPath: '#/properties/batteryPercent/type',
                  keyword: 'type',
                  params: { type: schema14.properties.batteryPercent.type },
                  message: 'must be number,null',
                },
              ];
              return false;
            }
            var valid0 = _errs4 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.batteryPresent !== undefined) {
              let data2 = data.batteryPresent;
              const _errs6 = errors;
              if (typeof data2 !== 'boolean' && data2 !== null) {
                validate13.errors = [
                  {
                    instancePath: instancePath + '/batteryPresent',
                    schemaPath: '#/properties/batteryPresent/type',
                    keyword: 'type',
                    params: { type: schema14.properties.batteryPresent.type },
                    message: 'must be boolean,null',
                  },
                ];
                return false;
              }
              var valid0 = _errs6 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.corePercent !== undefined) {
                let data3 = data.corePercent;
                const _errs8 = errors;
                if (!Array.isArray(data3) && data3 !== null) {
                  validate13.errors = [
                    {
                      instancePath: instancePath + '/corePercent',
                      schemaPath: '#/properties/corePercent/type',
                      keyword: 'type',
                      params: { type: schema14.properties.corePercent.type },
                      message: 'must be array,null',
                    },
                  ];
                  return false;
                }
                if (errors === _errs8) {
                  if (Array.isArray(data3)) {
                    var valid1 = true;
                    const len0 = data3.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      let data4 = data3[i0];
                      const _errs10 = errors;
                      if (!(typeof data4 == 'number') && data4 !== null) {
                        validate13.errors = [
                          {
                            instancePath: instancePath + '/corePercent/' + i0,
                            schemaPath: '#/properties/corePercent/items/type',
                            keyword: 'type',
                            params: {
                              type: schema14.properties.corePercent.items.type,
                            },
                            message: 'must be number,null',
                          },
                        ];
                        return false;
                      }
                      var valid1 = _errs10 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  }
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.cpuPercent !== undefined) {
                  let data5 = data.cpuPercent;
                  const _errs12 = errors;
                  if (!(typeof data5 == 'number') && data5 !== null) {
                    validate13.errors = [
                      {
                        instancePath: instancePath + '/cpuPercent',
                        schemaPath: '#/properties/cpuPercent/type',
                        keyword: 'type',
                        params: { type: schema14.properties.cpuPercent.type },
                        message: 'must be number,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs12 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.diskDevices !== undefined) {
                    let data6 = data.diskDevices;
                    const _errs14 = errors;
                    if (!Array.isArray(data6) && data6 !== null) {
                      validate13.errors = [
                        {
                          instancePath: instancePath + '/diskDevices',
                          schemaPath: '#/properties/diskDevices/type',
                          keyword: 'type',
                          params: {
                            type: schema14.properties.diskDevices.type,
                          },
                          message: 'must be array,null',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs14) {
                      if (Array.isArray(data6)) {
                        var valid2 = true;
                        const len1 = data6.length;
                        for (let i1 = 0; i1 < len1; i1++) {
                          let data7 = data6[i1];
                          const _errs16 = errors;
                          const _errs17 = errors;
                          if (errors === _errs17) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing0;
                              if (
                                (data7.id === undefined && (missing0 = 'id')) ||
                                (data7.name === undefined &&
                                  (missing0 = 'name'))
                              ) {
                                validate13.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/diskDevices/' + i1,
                                    schemaPath:
                                      '#/definitions/DiskDeviceRate/required',
                                    keyword: 'required',
                                    params: { missingProperty: missing0 },
                                    message:
                                      "must have required property '" +
                                      missing0 +
                                      "'",
                                  },
                                ];
                                return false;
                              } else {
                                const _errs19 = errors;
                                for (const key1 in data7) {
                                  if (!(
                                    key1 === 'id' ||
                                    key1 === 'name' ||
                                    key1 === 'readBytesPerSecond' ||
                                    key1 === 'writeBytesPerSecond'
                                  )) {
                                    validate13.errors = [
                                      {
                                        instancePath:
                                          instancePath + '/diskDevices/' + i1,
                                        schemaPath:
                                          '#/definitions/DiskDeviceRate/additionalProperties',
                                        keyword: 'additionalProperties',
                                        params: { additionalProperty: key1 },
                                        message:
                                          'must NOT have additional properties',
                                      },
                                    ];
                                    return false;
                                    break;
                                  }
                                }
                                if (_errs19 === errors) {
                                  if (data7.id !== undefined) {
                                    const _errs20 = errors;
                                    if (typeof data7.id !== 'string') {
                                      validate13.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/diskDevices/' +
                                            i1 +
                                            '/id',
                                          schemaPath:
                                            '#/definitions/DiskDeviceRate/properties/id/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid4 = _errs20 === errors;
                                  } else {
                                    var valid4 = true;
                                  }
                                  if (valid4) {
                                    if (data7.name !== undefined) {
                                      const _errs22 = errors;
                                      if (typeof data7.name !== 'string') {
                                        validate13.errors = [
                                          {
                                            instancePath:
                                              instancePath +
                                              '/diskDevices/' +
                                              i1 +
                                              '/name',
                                            schemaPath:
                                              '#/definitions/DiskDeviceRate/properties/name/type',
                                            keyword: 'type',
                                            params: { type: 'string' },
                                            message: 'must be string',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid4 = _errs22 === errors;
                                    } else {
                                      var valid4 = true;
                                    }
                                    if (valid4) {
                                      if (
                                        data7.readBytesPerSecond !== undefined
                                      ) {
                                        let data10 = data7.readBytesPerSecond;
                                        const _errs24 = errors;
                                        if (
                                          typeof data10 !== 'string' &&
                                          data10 !== null
                                        ) {
                                          validate13.errors = [
                                            {
                                              instancePath:
                                                instancePath +
                                                '/diskDevices/' +
                                                i1 +
                                                '/readBytesPerSecond',
                                              schemaPath:
                                                '#/definitions/DiskDeviceRate/properties/readBytesPerSecond/type',
                                              keyword: 'type',
                                              params: {
                                                type: schema15.properties
                                                  .readBytesPerSecond.type,
                                              },
                                              message: 'must be string,null',
                                            },
                                          ];
                                          return false;
                                        }
                                        var valid4 = _errs24 === errors;
                                      } else {
                                        var valid4 = true;
                                      }
                                      if (valid4) {
                                        if (
                                          data7.writeBytesPerSecond !==
                                          undefined
                                        ) {
                                          let data11 =
                                            data7.writeBytesPerSecond;
                                          const _errs26 = errors;
                                          if (
                                            typeof data11 !== 'string' &&
                                            data11 !== null
                                          ) {
                                            validate13.errors = [
                                              {
                                                instancePath:
                                                  instancePath +
                                                  '/diskDevices/' +
                                                  i1 +
                                                  '/writeBytesPerSecond',
                                                schemaPath:
                                                  '#/definitions/DiskDeviceRate/properties/writeBytesPerSecond/type',
                                                keyword: 'type',
                                                params: {
                                                  type: schema15.properties
                                                    .writeBytesPerSecond.type,
                                                },
                                                message: 'must be string,null',
                                              },
                                            ];
                                            return false;
                                          }
                                          var valid4 = _errs26 === errors;
                                        } else {
                                          var valid4 = true;
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            } else {
                              validate13.errors = [
                                {
                                  instancePath:
                                    instancePath + '/diskDevices/' + i1,
                                  schemaPath:
                                    '#/definitions/DiskDeviceRate/type',
                                  keyword: 'type',
                                  params: { type: 'object' },
                                  message: 'must be object',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid2 = _errs16 === errors;
                          if (!valid2) {
                            break;
                          }
                        }
                      }
                    }
                    var valid0 = _errs14 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.gpuPercent !== undefined) {
                      let data12 = data.gpuPercent;
                      const _errs28 = errors;
                      if (!(typeof data12 == 'number') && data12 !== null) {
                        validate13.errors = [
                          {
                            instancePath: instancePath + '/gpuPercent',
                            schemaPath: '#/properties/gpuPercent/type',
                            keyword: 'type',
                            params: {
                              type: schema14.properties.gpuPercent.type,
                            },
                            message: 'must be number,null',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs28 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.memoryActive !== undefined) {
                        let data13 = data.memoryActive;
                        const _errs30 = errors;
                        if (typeof data13 !== 'string' && data13 !== null) {
                          validate13.errors = [
                            {
                              instancePath: instancePath + '/memoryActive',
                              schemaPath: '#/properties/memoryActive/type',
                              keyword: 'type',
                              params: {
                                type: schema14.properties.memoryActive.type,
                              },
                              message: 'must be string,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs30 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.memoryAvailable !== undefined) {
                          let data14 = data.memoryAvailable;
                          const _errs32 = errors;
                          if (typeof data14 !== 'string' && data14 !== null) {
                            validate13.errors = [
                              {
                                instancePath: instancePath + '/memoryAvailable',
                                schemaPath: '#/properties/memoryAvailable/type',
                                keyword: 'type',
                                params: {
                                  type: schema14.properties.memoryAvailable
                                    .type,
                                },
                                message: 'must be string,null',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs32 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.memoryCompressed !== undefined) {
                            let data15 = data.memoryCompressed;
                            const _errs34 = errors;
                            if (typeof data15 !== 'string' && data15 !== null) {
                              validate13.errors = [
                                {
                                  instancePath:
                                    instancePath + '/memoryCompressed',
                                  schemaPath:
                                    '#/properties/memoryCompressed/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema14.properties.memoryCompressed
                                      .type,
                                  },
                                  message: 'must be string,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs34 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.memoryFree !== undefined) {
                              let data16 = data.memoryFree;
                              const _errs36 = errors;
                              if (
                                typeof data16 !== 'string' &&
                                data16 !== null
                              ) {
                                validate13.errors = [
                                  {
                                    instancePath: instancePath + '/memoryFree',
                                    schemaPath: '#/properties/memoryFree/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema14.properties.memoryFree.type,
                                    },
                                    message: 'must be string,null',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs36 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.memoryInactive !== undefined) {
                                let data17 = data.memoryInactive;
                                const _errs38 = errors;
                                if (
                                  typeof data17 !== 'string' &&
                                  data17 !== null
                                ) {
                                  validate13.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/memoryInactive',
                                      schemaPath:
                                        '#/properties/memoryInactive/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema14.properties.memoryInactive
                                          .type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs38 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.memoryPressure !== undefined) {
                                  let data18 = data.memoryPressure;
                                  const _errs40 = errors;
                                  const _errs41 = errors;
                                  let valid5 = false;
                                  const _errs42 = errors;
                                  if (typeof data18 !== 'string') {
                                    const err0 = {
                                      instancePath:
                                        instancePath + '/memoryPressure',
                                      schemaPath:
                                        '#/definitions/MemoryPressure/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err0];
                                    } else {
                                      vErrors.push(err0);
                                    }
                                    errors++;
                                  }
                                  if (!(
                                    data18 === 'normal' ||
                                    data18 === 'warning' ||
                                    data18 === 'critical'
                                  )) {
                                    const err1 = {
                                      instancePath:
                                        instancePath + '/memoryPressure',
                                      schemaPath:
                                        '#/definitions/MemoryPressure/enum',
                                      keyword: 'enum',
                                      params: { allowedValues: schema16.enum },
                                      message:
                                        'must be equal to one of the allowed values',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err1];
                                    } else {
                                      vErrors.push(err1);
                                    }
                                    errors++;
                                  }
                                  var _valid0 = _errs42 === errors;
                                  valid5 = valid5 || _valid0;
                                  if (!valid5) {
                                    const _errs45 = errors;
                                    if (data18 !== null) {
                                      const err2 = {
                                        instancePath:
                                          instancePath + '/memoryPressure',
                                        schemaPath:
                                          '#/properties/memoryPressure/anyOf/1/type',
                                        keyword: 'type',
                                        params: { type: 'null' },
                                        message: 'must be null',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err2];
                                      } else {
                                        vErrors.push(err2);
                                      }
                                      errors++;
                                    }
                                    var _valid0 = _errs45 === errors;
                                    valid5 = valid5 || _valid0;
                                  }
                                  if (!valid5) {
                                    const err3 = {
                                      instancePath:
                                        instancePath + '/memoryPressure',
                                      schemaPath:
                                        '#/properties/memoryPressure/anyOf',
                                      keyword: 'anyOf',
                                      params: {},
                                      message: 'must match a schema in anyOf',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err3];
                                    } else {
                                      vErrors.push(err3);
                                    }
                                    errors++;
                                    validate13.errors = vErrors;
                                    return false;
                                  } else {
                                    errors = _errs41;
                                    if (vErrors !== null) {
                                      if (_errs41) {
                                        vErrors.length = _errs41;
                                      } else {
                                        vErrors = null;
                                      }
                                    }
                                  }
                                  var valid0 = _errs40 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.memoryTotal !== undefined) {
                                    let data19 = data.memoryTotal;
                                    const _errs47 = errors;
                                    if (
                                      typeof data19 !== 'string' &&
                                      data19 !== null
                                    ) {
                                      validate13.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/memoryTotal',
                                          schemaPath:
                                            '#/properties/memoryTotal/type',
                                          keyword: 'type',
                                          params: {
                                            type: schema14.properties
                                              .memoryTotal.type,
                                          },
                                          message: 'must be string,null',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid0 = _errs47 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.memoryWired !== undefined) {
                                      let data20 = data.memoryWired;
                                      const _errs49 = errors;
                                      if (
                                        typeof data20 !== 'string' &&
                                        data20 !== null
                                      ) {
                                        validate13.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/memoryWired',
                                            schemaPath:
                                              '#/properties/memoryWired/type',
                                            keyword: 'type',
                                            params: {
                                              type: schema14.properties
                                                .memoryWired.type,
                                            },
                                            message: 'must be string,null',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid0 = _errs49 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (
                                        data.networkInterfaceCount !== undefined
                                      ) {
                                        let data21 = data.networkInterfaceCount;
                                        const _errs51 = errors;
                                        if (
                                          !(
                                            typeof data21 == 'number' &&
                                            !(data21 % 1) &&
                                            !isNaN(data21)
                                          ) &&
                                          data21 !== null
                                        ) {
                                          validate13.errors = [
                                            {
                                              instancePath:
                                                instancePath +
                                                '/networkInterfaceCount',
                                              schemaPath:
                                                '#/properties/networkInterfaceCount/type',
                                              keyword: 'type',
                                              params: {
                                                type: schema14.properties
                                                  .networkInterfaceCount.type,
                                              },
                                              message: 'must be integer,null',
                                            },
                                          ];
                                          return false;
                                        }
                                        if (errors === _errs51) {
                                          if (typeof data21 == 'number') {
                                            if (data21 < 0 || isNaN(data21)) {
                                              validate13.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/networkInterfaceCount',
                                                  schemaPath:
                                                    '#/properties/networkInterfaceCount/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                },
                                              ];
                                              return false;
                                            }
                                          }
                                        }
                                        var valid0 = _errs51 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (
                                          data.networkReceiveBytesPerSecond !==
                                          undefined
                                        ) {
                                          let data22 =
                                            data.networkReceiveBytesPerSecond;
                                          const _errs53 = errors;
                                          if (
                                            typeof data22 !== 'string' &&
                                            data22 !== null
                                          ) {
                                            validate13.errors = [
                                              {
                                                instancePath:
                                                  instancePath +
                                                  '/networkReceiveBytesPerSecond',
                                                schemaPath:
                                                  '#/properties/networkReceiveBytesPerSecond/type',
                                                keyword: 'type',
                                                params: {
                                                  type: schema14.properties
                                                    .networkReceiveBytesPerSecond
                                                    .type,
                                                },
                                                message: 'must be string,null',
                                              },
                                            ];
                                            return false;
                                          }
                                          var valid0 = _errs53 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                        if (valid0) {
                                          if (
                                            data.networkSendBytesPerSecond !==
                                            undefined
                                          ) {
                                            let data23 =
                                              data.networkSendBytesPerSecond;
                                            const _errs55 = errors;
                                            if (
                                              typeof data23 !== 'string' &&
                                              data23 !== null
                                            ) {
                                              validate13.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/networkSendBytesPerSecond',
                                                  schemaPath:
                                                    '#/properties/networkSendBytesPerSecond/type',
                                                  keyword: 'type',
                                                  params: {
                                                    type: schema14.properties
                                                      .networkSendBytesPerSecond
                                                      .type,
                                                  },
                                                  message:
                                                    'must be string,null',
                                                },
                                              ];
                                              return false;
                                            }
                                            var valid0 = _errs55 === errors;
                                          } else {
                                            var valid0 = true;
                                          }
                                          if (valid0) {
                                            if (data.onAcPower !== undefined) {
                                              let data24 = data.onAcPower;
                                              const _errs57 = errors;
                                              if (
                                                typeof data24 !== 'boolean' &&
                                                data24 !== null
                                              ) {
                                                validate13.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath +
                                                      '/onAcPower',
                                                    schemaPath:
                                                      '#/properties/onAcPower/type',
                                                    keyword: 'type',
                                                    params: {
                                                      type: schema14.properties
                                                        .onAcPower.type,
                                                    },
                                                    message:
                                                      'must be boolean,null',
                                                  },
                                                ];
                                                return false;
                                              }
                                              var valid0 = _errs57 === errors;
                                            } else {
                                              var valid0 = true;
                                            }
                                            if (valid0) {
                                              if (
                                                data.swapTotal !== undefined
                                              ) {
                                                let data25 = data.swapTotal;
                                                const _errs59 = errors;
                                                if (
                                                  typeof data25 !== 'string' &&
                                                  data25 !== null
                                                ) {
                                                  validate13.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath +
                                                        '/swapTotal',
                                                      schemaPath:
                                                        '#/properties/swapTotal/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: schema14
                                                          .properties.swapTotal
                                                          .type,
                                                      },
                                                      message:
                                                        'must be string,null',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                                var valid0 = _errs59 === errors;
                                              } else {
                                                var valid0 = true;
                                              }
                                              if (valid0) {
                                                if (
                                                  data.swapUsed !== undefined
                                                ) {
                                                  let data26 = data.swapUsed;
                                                  const _errs61 = errors;
                                                  if (
                                                    typeof data26 !==
                                                      'string' &&
                                                    data26 !== null
                                                  ) {
                                                    validate13.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/swapUsed',
                                                        schemaPath:
                                                          '#/properties/swapUsed/type',
                                                        keyword: 'type',
                                                        params: {
                                                          type: schema14
                                                            .properties.swapUsed
                                                            .type,
                                                        },
                                                        message:
                                                          'must be string,null',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                  var valid0 =
                                                    _errs61 === errors;
                                                } else {
                                                  var valid0 = true;
                                                }
                                                if (valid0) {
                                                  if (
                                                    data.thermalState !==
                                                    undefined
                                                  ) {
                                                    let data27 =
                                                      data.thermalState;
                                                    const _errs63 = errors;
                                                    const _errs64 = errors;
                                                    let valid7 = false;
                                                    const _errs65 = errors;
                                                    if (
                                                      typeof data27 !== 'string'
                                                    ) {
                                                      const err4 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/thermalState',
                                                        schemaPath:
                                                          '#/definitions/ThermalState/type',
                                                        keyword: 'type',
                                                        params: {
                                                          type: 'string',
                                                        },
                                                        message:
                                                          'must be string',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err4];
                                                      } else {
                                                        vErrors.push(err4);
                                                      }
                                                      errors++;
                                                    }
                                                    if (!(
                                                      data27 === 'nominal' ||
                                                      data27 === 'fair' ||
                                                      data27 === 'serious' ||
                                                      data27 === 'critical'
                                                    )) {
                                                      const err5 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/thermalState',
                                                        schemaPath:
                                                          '#/definitions/ThermalState/enum',
                                                        keyword: 'enum',
                                                        params: {
                                                          allowedValues:
                                                            schema17.enum,
                                                        },
                                                        message:
                                                          'must be equal to one of the allowed values',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err5];
                                                      } else {
                                                        vErrors.push(err5);
                                                      }
                                                      errors++;
                                                    }
                                                    var _valid1 =
                                                      _errs65 === errors;
                                                    valid7 = valid7 || _valid1;
                                                    if (!valid7) {
                                                      const _errs68 = errors;
                                                      if (data27 !== null) {
                                                        const err6 = {
                                                          instancePath:
                                                            instancePath +
                                                            '/thermalState',
                                                          schemaPath:
                                                            '#/properties/thermalState/anyOf/1/type',
                                                          keyword: 'type',
                                                          params: {
                                                            type: 'null',
                                                          },
                                                          message:
                                                            'must be null',
                                                        };
                                                        if (vErrors === null) {
                                                          vErrors = [err6];
                                                        } else {
                                                          vErrors.push(err6);
                                                        }
                                                        errors++;
                                                      }
                                                      var _valid1 =
                                                        _errs68 === errors;
                                                      valid7 =
                                                        valid7 || _valid1;
                                                    }
                                                    if (!valid7) {
                                                      const err7 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/thermalState',
                                                        schemaPath:
                                                          '#/properties/thermalState/anyOf',
                                                        keyword: 'anyOf',
                                                        params: {},
                                                        message:
                                                          'must match a schema in anyOf',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err7];
                                                      } else {
                                                        vErrors.push(err7);
                                                      }
                                                      errors++;
                                                      validate13.errors =
                                                        vErrors;
                                                      return false;
                                                    } else {
                                                      errors = _errs64;
                                                      if (vErrors !== null) {
                                                        if (_errs64) {
                                                          vErrors.length =
                                                            _errs64;
                                                        } else {
                                                          vErrors = null;
                                                        }
                                                      }
                                                    }
                                                    var valid0 =
                                                      _errs63 === errors;
                                                  } else {
                                                    var valid0 = true;
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate13.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate13.errors = vErrors;
  return errors === 0;
}
const schema18 = {
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    processes: {
      type: 'array',
      items: { $ref: '#/definitions/ProcessSample' },
    },
    supported: { type: 'boolean' },
    unavailable: { type: 'integer', format: 'uint32', minimum: 0 },
  },
  additionalProperties: false,
  required: ['supported', 'complete', 'unavailable', 'processes'],
};
const schema19 = {
  type: 'object',
  properties: {
    appKey: { type: ['string', 'null'] },
    appName: { type: ['string', 'null'] },
    cpuPercent: { type: ['number', 'null'], format: 'double' },
    instanceId: {
      description:
        'Local, opaque instance identity; never follow a reused PID.',
      type: ['string', 'null'],
    },
    name: { type: 'string' },
    pid: { type: 'integer', format: 'uint32', minimum: 0 },
    readBytesPerSecond: { type: ['string', 'null'] },
    residentBytes: { type: ['string', 'null'] },
    writeBytesPerSecond: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: ['pid', 'name'],
};
function validate15(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.supported === undefined && (missing0 = 'supported')) ||
        (data.complete === undefined && (missing0 = 'complete')) ||
        (data.unavailable === undefined && (missing0 = 'unavailable')) ||
        (data.processes === undefined && (missing0 = 'processes'))
      ) {
        validate15.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'complete' ||
            key0 === 'processes' ||
            key0 === 'supported' ||
            key0 === 'unavailable'
          )) {
            validate15.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.complete !== undefined) {
            const _errs2 = errors;
            if (typeof data.complete !== 'boolean') {
              validate15.errors = [
                {
                  instancePath: instancePath + '/complete',
                  schemaPath: '#/properties/complete/type',
                  keyword: 'type',
                  params: { type: 'boolean' },
                  message: 'must be boolean',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.processes !== undefined) {
              let data1 = data.processes;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    let data2 = data1[i0];
                    const _errs6 = errors;
                    const _errs7 = errors;
                    if (errors === _errs7) {
                      if (
                        data2 &&
                        typeof data2 == 'object' &&
                        !Array.isArray(data2)
                      ) {
                        let missing1;
                        if (
                          (data2.pid === undefined && (missing1 = 'pid')) ||
                          (data2.name === undefined && (missing1 = 'name'))
                        ) {
                          validate15.errors = [
                            {
                              instancePath: instancePath + '/processes/' + i0,
                              schemaPath:
                                '#/definitions/ProcessSample/required',
                              keyword: 'required',
                              params: { missingProperty: missing1 },
                              message:
                                "must have required property '" +
                                missing1 +
                                "'",
                            },
                          ];
                          return false;
                        } else {
                          const _errs9 = errors;
                          for (const key1 in data2) {
                            if (!func2.call(schema19.properties, key1)) {
                              validate15.errors = [
                                {
                                  instancePath:
                                    instancePath + '/processes/' + i0,
                                  schemaPath:
                                    '#/definitions/ProcessSample/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key1 },
                                  message:
                                    'must NOT have additional properties',
                                },
                              ];
                              return false;
                              break;
                            }
                          }
                          if (_errs9 === errors) {
                            if (data2.appKey !== undefined) {
                              let data3 = data2.appKey;
                              const _errs10 = errors;
                              if (typeof data3 !== 'string' && data3 !== null) {
                                validate15.errors = [
                                  {
                                    instancePath:
                                      instancePath +
                                      '/processes/' +
                                      i0 +
                                      '/appKey',
                                    schemaPath:
                                      '#/definitions/ProcessSample/properties/appKey/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema19.properties.appKey.type,
                                    },
                                    message: 'must be string,null',
                                  },
                                ];
                                return false;
                              }
                              var valid3 = _errs10 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data2.appName !== undefined) {
                                let data4 = data2.appName;
                                const _errs12 = errors;
                                if (
                                  typeof data4 !== 'string' &&
                                  data4 !== null
                                ) {
                                  validate15.errors = [
                                    {
                                      instancePath:
                                        instancePath +
                                        '/processes/' +
                                        i0 +
                                        '/appName',
                                      schemaPath:
                                        '#/definitions/ProcessSample/properties/appName/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema19.properties.appName.type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid3 = _errs12 === errors;
                              } else {
                                var valid3 = true;
                              }
                              if (valid3) {
                                if (data2.cpuPercent !== undefined) {
                                  let data5 = data2.cpuPercent;
                                  const _errs14 = errors;
                                  if (
                                    !(typeof data5 == 'number') &&
                                    data5 !== null
                                  ) {
                                    validate15.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/processes/' +
                                          i0 +
                                          '/cpuPercent',
                                        schemaPath:
                                          '#/definitions/ProcessSample/properties/cpuPercent/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema19.properties.cpuPercent
                                            .type,
                                        },
                                        message: 'must be number,null',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid3 = _errs14 === errors;
                                } else {
                                  var valid3 = true;
                                }
                                if (valid3) {
                                  if (data2.instanceId !== undefined) {
                                    let data6 = data2.instanceId;
                                    const _errs16 = errors;
                                    if (
                                      typeof data6 !== 'string' &&
                                      data6 !== null
                                    ) {
                                      validate15.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/processes/' +
                                            i0 +
                                            '/instanceId',
                                          schemaPath:
                                            '#/definitions/ProcessSample/properties/instanceId/type',
                                          keyword: 'type',
                                          params: {
                                            type: schema19.properties.instanceId
                                              .type,
                                          },
                                          message: 'must be string,null',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid3 = _errs16 === errors;
                                  } else {
                                    var valid3 = true;
                                  }
                                  if (valid3) {
                                    if (data2.name !== undefined) {
                                      const _errs18 = errors;
                                      if (typeof data2.name !== 'string') {
                                        validate15.errors = [
                                          {
                                            instancePath:
                                              instancePath +
                                              '/processes/' +
                                              i0 +
                                              '/name',
                                            schemaPath:
                                              '#/definitions/ProcessSample/properties/name/type',
                                            keyword: 'type',
                                            params: { type: 'string' },
                                            message: 'must be string',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid3 = _errs18 === errors;
                                    } else {
                                      var valid3 = true;
                                    }
                                    if (valid3) {
                                      if (data2.pid !== undefined) {
                                        let data8 = data2.pid;
                                        const _errs20 = errors;
                                        if (!(
                                          typeof data8 == 'number' &&
                                          !(data8 % 1) &&
                                          !isNaN(data8)
                                        )) {
                                          validate15.errors = [
                                            {
                                              instancePath:
                                                instancePath +
                                                '/processes/' +
                                                i0 +
                                                '/pid',
                                              schemaPath:
                                                '#/definitions/ProcessSample/properties/pid/type',
                                              keyword: 'type',
                                              params: { type: 'integer' },
                                              message: 'must be integer',
                                            },
                                          ];
                                          return false;
                                        }
                                        if (errors === _errs20) {
                                          if (typeof data8 == 'number') {
                                            if (data8 < 0 || isNaN(data8)) {
                                              validate15.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/processes/' +
                                                    i0 +
                                                    '/pid',
                                                  schemaPath:
                                                    '#/definitions/ProcessSample/properties/pid/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                },
                                              ];
                                              return false;
                                            }
                                          }
                                        }
                                        var valid3 = _errs20 === errors;
                                      } else {
                                        var valid3 = true;
                                      }
                                      if (valid3) {
                                        if (
                                          data2.readBytesPerSecond !== undefined
                                        ) {
                                          let data9 = data2.readBytesPerSecond;
                                          const _errs22 = errors;
                                          if (
                                            typeof data9 !== 'string' &&
                                            data9 !== null
                                          ) {
                                            validate15.errors = [
                                              {
                                                instancePath:
                                                  instancePath +
                                                  '/processes/' +
                                                  i0 +
                                                  '/readBytesPerSecond',
                                                schemaPath:
                                                  '#/definitions/ProcessSample/properties/readBytesPerSecond/type',
                                                keyword: 'type',
                                                params: {
                                                  type: schema19.properties
                                                    .readBytesPerSecond.type,
                                                },
                                                message: 'must be string,null',
                                              },
                                            ];
                                            return false;
                                          }
                                          var valid3 = _errs22 === errors;
                                        } else {
                                          var valid3 = true;
                                        }
                                        if (valid3) {
                                          if (
                                            data2.residentBytes !== undefined
                                          ) {
                                            let data10 = data2.residentBytes;
                                            const _errs24 = errors;
                                            if (
                                              typeof data10 !== 'string' &&
                                              data10 !== null
                                            ) {
                                              validate15.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/processes/' +
                                                    i0 +
                                                    '/residentBytes',
                                                  schemaPath:
                                                    '#/definitions/ProcessSample/properties/residentBytes/type',
                                                  keyword: 'type',
                                                  params: {
                                                    type: schema19.properties
                                                      .residentBytes.type,
                                                  },
                                                  message:
                                                    'must be string,null',
                                                },
                                              ];
                                              return false;
                                            }
                                            var valid3 = _errs24 === errors;
                                          } else {
                                            var valid3 = true;
                                          }
                                          if (valid3) {
                                            if (
                                              data2.writeBytesPerSecond !==
                                              undefined
                                            ) {
                                              let data11 =
                                                data2.writeBytesPerSecond;
                                              const _errs26 = errors;
                                              if (
                                                typeof data11 !== 'string' &&
                                                data11 !== null
                                              ) {
                                                validate15.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath +
                                                      '/processes/' +
                                                      i0 +
                                                      '/writeBytesPerSecond',
                                                    schemaPath:
                                                      '#/definitions/ProcessSample/properties/writeBytesPerSecond/type',
                                                    keyword: 'type',
                                                    params: {
                                                      type: schema19.properties
                                                        .writeBytesPerSecond
                                                        .type,
                                                    },
                                                    message:
                                                      'must be string,null',
                                                  },
                                                ];
                                                return false;
                                              }
                                              var valid3 = _errs26 === errors;
                                            } else {
                                              var valid3 = true;
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      } else {
                        validate15.errors = [
                          {
                            instancePath: instancePath + '/processes/' + i0,
                            schemaPath: '#/definitions/ProcessSample/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate15.errors = [
                    {
                      instancePath: instancePath + '/processes',
                      schemaPath: '#/properties/processes/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.supported !== undefined) {
                const _errs28 = errors;
                if (typeof data.supported !== 'boolean') {
                  validate15.errors = [
                    {
                      instancePath: instancePath + '/supported',
                      schemaPath: '#/properties/supported/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs28 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.unavailable !== undefined) {
                  let data13 = data.unavailable;
                  const _errs30 = errors;
                  if (!(
                    typeof data13 == 'number' &&
                    !(data13 % 1) &&
                    !isNaN(data13)
                  )) {
                    validate15.errors = [
                      {
                        instancePath: instancePath + '/unavailable',
                        schemaPath: '#/properties/unavailable/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs30) {
                    if (typeof data13 == 'number') {
                      if (data13 < 0 || isNaN(data13)) {
                        validate15.errors = [
                          {
                            instancePath: instancePath + '/unavailable',
                            schemaPath: '#/properties/unavailable/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs30 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate15.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate15.errors = vErrors;
  return errors === 0;
}
function validate10(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  const _errs0 = errors;
  let valid0 = false;
  let passing0 = null;
  const _errs1 = errors;
  if (errors === _errs1) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.data === undefined && (missing0 = 'data'))
      ) {
        const err0 = {
          instancePath,
          schemaPath: '#/oneOf/0/required',
          keyword: 'required',
          params: { missingProperty: missing0 },
          message: "must have required property '" + missing0 + "'",
        };
        if (vErrors === null) {
          vErrors = [err0];
        } else {
          vErrors.push(err0);
        }
        errors++;
      } else {
        if (data.data !== undefined) {
          const _errs3 = errors;
          if (
            !validate11(data.data, {
              instancePath: instancePath + '/data',
              parentData: data,
              parentDataProperty: 'data',
              rootData,
            })
          ) {
            vErrors =
              vErrors === null
                ? validate11.errors
                : vErrors.concat(validate11.errors);
            errors = vErrors.length;
          }
          var valid1 = _errs3 === errors;
        } else {
          var valid1 = true;
        }
        if (valid1) {
          if (data.kind !== undefined) {
            let data1 = data.kind;
            const _errs4 = errors;
            if (typeof data1 !== 'string') {
              const err1 = {
                instancePath: instancePath + '/kind',
                schemaPath: '#/oneOf/0/properties/kind/type',
                keyword: 'type',
                params: { type: 'string' },
                message: 'must be string',
              };
              if (vErrors === null) {
                vErrors = [err1];
              } else {
                vErrors.push(err1);
              }
              errors++;
            }
            if ('applications' !== data1) {
              const err2 = {
                instancePath: instancePath + '/kind',
                schemaPath: '#/oneOf/0/properties/kind/const',
                keyword: 'const',
                params: { allowedValue: 'applications' },
                message: 'must be equal to constant',
              };
              if (vErrors === null) {
                vErrors = [err2];
              } else {
                vErrors.push(err2);
              }
              errors++;
            }
            var valid1 = _errs4 === errors;
          } else {
            var valid1 = true;
          }
        }
      }
    } else {
      const err3 = {
        instancePath,
        schemaPath: '#/oneOf/0/type',
        keyword: 'type',
        params: { type: 'object' },
        message: 'must be object',
      };
      if (vErrors === null) {
        vErrors = [err3];
      } else {
        vErrors.push(err3);
      }
      errors++;
    }
  }
  var _valid0 = _errs1 === errors;
  if (_valid0) {
    valid0 = true;
    passing0 = 0;
  }
  const _errs6 = errors;
  if (errors === _errs6) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing1;
      if (
        (data.kind === undefined && (missing1 = 'kind')) ||
        (data.data === undefined && (missing1 = 'data'))
      ) {
        const err4 = {
          instancePath,
          schemaPath: '#/oneOf/1/required',
          keyword: 'required',
          params: { missingProperty: missing1 },
          message: "must have required property '" + missing1 + "'",
        };
        if (vErrors === null) {
          vErrors = [err4];
        } else {
          vErrors.push(err4);
        }
        errors++;
      } else {
        if (data.data !== undefined) {
          const _errs8 = errors;
          if (
            !validate13(data.data, {
              instancePath: instancePath + '/data',
              parentData: data,
              parentDataProperty: 'data',
              rootData,
            })
          ) {
            vErrors =
              vErrors === null
                ? validate13.errors
                : vErrors.concat(validate13.errors);
            errors = vErrors.length;
          }
          var valid2 = _errs8 === errors;
        } else {
          var valid2 = true;
        }
        if (valid2) {
          if (data.kind !== undefined) {
            let data3 = data.kind;
            const _errs9 = errors;
            if (typeof data3 !== 'string') {
              const err5 = {
                instancePath: instancePath + '/kind',
                schemaPath: '#/oneOf/1/properties/kind/type',
                keyword: 'type',
                params: { type: 'string' },
                message: 'must be string',
              };
              if (vErrors === null) {
                vErrors = [err5];
              } else {
                vErrors.push(err5);
              }
              errors++;
            }
            if ('resources' !== data3) {
              const err6 = {
                instancePath: instancePath + '/kind',
                schemaPath: '#/oneOf/1/properties/kind/const',
                keyword: 'const',
                params: { allowedValue: 'resources' },
                message: 'must be equal to constant',
              };
              if (vErrors === null) {
                vErrors = [err6];
              } else {
                vErrors.push(err6);
              }
              errors++;
            }
            var valid2 = _errs9 === errors;
          } else {
            var valid2 = true;
          }
        }
      }
    } else {
      const err7 = {
        instancePath,
        schemaPath: '#/oneOf/1/type',
        keyword: 'type',
        params: { type: 'object' },
        message: 'must be object',
      };
      if (vErrors === null) {
        vErrors = [err7];
      } else {
        vErrors.push(err7);
      }
      errors++;
    }
  }
  var _valid0 = _errs6 === errors;
  if (_valid0 && valid0) {
    valid0 = false;
    passing0 = [passing0, 1];
  } else {
    if (_valid0) {
      valid0 = true;
      passing0 = 1;
    }
    const _errs11 = errors;
    if (errors === _errs11) {
      if (data && typeof data == 'object' && !Array.isArray(data)) {
        let missing2;
        if (
          (data.kind === undefined && (missing2 = 'kind')) ||
          (data.data === undefined && (missing2 = 'data'))
        ) {
          const err8 = {
            instancePath,
            schemaPath: '#/oneOf/2/required',
            keyword: 'required',
            params: { missingProperty: missing2 },
            message: "must have required property '" + missing2 + "'",
          };
          if (vErrors === null) {
            vErrors = [err8];
          } else {
            vErrors.push(err8);
          }
          errors++;
        } else {
          if (data.data !== undefined) {
            const _errs13 = errors;
            if (
              !validate15(data.data, {
                instancePath: instancePath + '/data',
                parentData: data,
                parentDataProperty: 'data',
                rootData,
              })
            ) {
              vErrors =
                vErrors === null
                  ? validate15.errors
                  : vErrors.concat(validate15.errors);
              errors = vErrors.length;
            }
            var valid3 = _errs13 === errors;
          } else {
            var valid3 = true;
          }
          if (valid3) {
            if (data.kind !== undefined) {
              let data5 = data.kind;
              const _errs14 = errors;
              if (typeof data5 !== 'string') {
                const err9 = {
                  instancePath: instancePath + '/kind',
                  schemaPath: '#/oneOf/2/properties/kind/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                };
                if (vErrors === null) {
                  vErrors = [err9];
                } else {
                  vErrors.push(err9);
                }
                errors++;
              }
              if ('processes' !== data5) {
                const err10 = {
                  instancePath: instancePath + '/kind',
                  schemaPath: '#/oneOf/2/properties/kind/const',
                  keyword: 'const',
                  params: { allowedValue: 'processes' },
                  message: 'must be equal to constant',
                };
                if (vErrors === null) {
                  vErrors = [err10];
                } else {
                  vErrors.push(err10);
                }
                errors++;
              }
              var valid3 = _errs14 === errors;
            } else {
              var valid3 = true;
            }
          }
        }
      } else {
        const err11 = {
          instancePath,
          schemaPath: '#/oneOf/2/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        };
        if (vErrors === null) {
          vErrors = [err11];
        } else {
          vErrors.push(err11);
        }
        errors++;
      }
    }
    var _valid0 = _errs11 === errors;
    if (_valid0 && valid0) {
      valid0 = false;
      passing0 = [passing0, 2];
    } else {
      if (_valid0) {
        valid0 = true;
        passing0 = 2;
      }
      const _errs16 = errors;
      if (errors === _errs16) {
        if (data && typeof data == 'object' && !Array.isArray(data)) {
          let missing3;
          if (
            (data.kind === undefined && (missing3 = 'kind')) ||
            (data.data === undefined && (missing3 = 'data'))
          ) {
            const err12 = {
              instancePath,
              schemaPath: '#/oneOf/3/required',
              keyword: 'required',
              params: { missingProperty: missing3 },
              message: "must have required property '" + missing3 + "'",
            };
            if (vErrors === null) {
              vErrors = [err12];
            } else {
              vErrors.push(err12);
            }
            errors++;
          } else {
            if (data.data !== undefined) {
              let data6 = data.data;
              const _errs18 = errors;
              const _errs19 = errors;
              if (errors === _errs19) {
                if (
                  data6 &&
                  typeof data6 == 'object' &&
                  !Array.isArray(data6)
                ) {
                  let missing4;
                  if (
                    (data6.logicalBytes === undefined &&
                      (missing4 = 'logicalBytes')) ||
                    (data6.files === undefined && (missing4 = 'files')) ||
                    (data6.complete === undefined && (missing4 = 'complete'))
                  ) {
                    const err13 = {
                      instancePath: instancePath + '/data',
                      schemaPath: '#/definitions/ApplicationSize/required',
                      keyword: 'required',
                      params: { missingProperty: missing4 },
                      message: "must have required property '" + missing4 + "'",
                    };
                    if (vErrors === null) {
                      vErrors = [err13];
                    } else {
                      vErrors.push(err13);
                    }
                    errors++;
                  } else {
                    const _errs21 = errors;
                    for (const key0 in data6) {
                      if (!(
                        key0 === 'complete' ||
                        key0 === 'files' ||
                        key0 === 'logicalBytes'
                      )) {
                        const err14 = {
                          instancePath: instancePath + '/data',
                          schemaPath:
                            '#/definitions/ApplicationSize/additionalProperties',
                          keyword: 'additionalProperties',
                          params: { additionalProperty: key0 },
                          message: 'must NOT have additional properties',
                        };
                        if (vErrors === null) {
                          vErrors = [err14];
                        } else {
                          vErrors.push(err14);
                        }
                        errors++;
                        break;
                      }
                    }
                    if (_errs21 === errors) {
                      if (data6.complete !== undefined) {
                        const _errs22 = errors;
                        if (typeof data6.complete !== 'boolean') {
                          const err15 = {
                            instancePath: instancePath + '/data/complete',
                            schemaPath:
                              '#/definitions/ApplicationSize/properties/complete/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          };
                          if (vErrors === null) {
                            vErrors = [err15];
                          } else {
                            vErrors.push(err15);
                          }
                          errors++;
                        }
                        var valid6 = _errs22 === errors;
                      } else {
                        var valid6 = true;
                      }
                      if (valid6) {
                        if (data6.files !== undefined) {
                          let data8 = data6.files;
                          const _errs24 = errors;
                          if (!(
                            typeof data8 == 'number' &&
                            !(data8 % 1) &&
                            !isNaN(data8)
                          )) {
                            const err16 = {
                              instancePath: instancePath + '/data/files',
                              schemaPath:
                                '#/definitions/ApplicationSize/properties/files/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            };
                            if (vErrors === null) {
                              vErrors = [err16];
                            } else {
                              vErrors.push(err16);
                            }
                            errors++;
                          }
                          if (errors === _errs24) {
                            if (typeof data8 == 'number') {
                              if (data8 < 0 || isNaN(data8)) {
                                const err17 = {
                                  instancePath: instancePath + '/data/files',
                                  schemaPath:
                                    '#/definitions/ApplicationSize/properties/files/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                };
                                if (vErrors === null) {
                                  vErrors = [err17];
                                } else {
                                  vErrors.push(err17);
                                }
                                errors++;
                              }
                            }
                          }
                          var valid6 = _errs24 === errors;
                        } else {
                          var valid6 = true;
                        }
                        if (valid6) {
                          if (data6.logicalBytes !== undefined) {
                            const _errs26 = errors;
                            if (typeof data6.logicalBytes !== 'string') {
                              const err18 = {
                                instancePath:
                                  instancePath + '/data/logicalBytes',
                                schemaPath:
                                  '#/definitions/ApplicationSize/properties/logicalBytes/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              };
                              if (vErrors === null) {
                                vErrors = [err18];
                              } else {
                                vErrors.push(err18);
                              }
                              errors++;
                            }
                            var valid6 = _errs26 === errors;
                          } else {
                            var valid6 = true;
                          }
                        }
                      }
                    }
                  }
                } else {
                  const err19 = {
                    instancePath: instancePath + '/data',
                    schemaPath: '#/definitions/ApplicationSize/type',
                    keyword: 'type',
                    params: { type: 'object' },
                    message: 'must be object',
                  };
                  if (vErrors === null) {
                    vErrors = [err19];
                  } else {
                    vErrors.push(err19);
                  }
                  errors++;
                }
              }
              var valid4 = _errs18 === errors;
            } else {
              var valid4 = true;
            }
            if (valid4) {
              if (data.kind !== undefined) {
                let data10 = data.kind;
                const _errs28 = errors;
                if (typeof data10 !== 'string') {
                  const err20 = {
                    instancePath: instancePath + '/kind',
                    schemaPath: '#/oneOf/3/properties/kind/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  };
                  if (vErrors === null) {
                    vErrors = [err20];
                  } else {
                    vErrors.push(err20);
                  }
                  errors++;
                }
                if ('applicationSize' !== data10) {
                  const err21 = {
                    instancePath: instancePath + '/kind',
                    schemaPath: '#/oneOf/3/properties/kind/const',
                    keyword: 'const',
                    params: { allowedValue: 'applicationSize' },
                    message: 'must be equal to constant',
                  };
                  if (vErrors === null) {
                    vErrors = [err21];
                  } else {
                    vErrors.push(err21);
                  }
                  errors++;
                }
                var valid4 = _errs28 === errors;
              } else {
                var valid4 = true;
              }
            }
          }
        } else {
          const err22 = {
            instancePath,
            schemaPath: '#/oneOf/3/type',
            keyword: 'type',
            params: { type: 'object' },
            message: 'must be object',
          };
          if (vErrors === null) {
            vErrors = [err22];
          } else {
            vErrors.push(err22);
          }
          errors++;
        }
      }
      var _valid0 = _errs16 === errors;
      if (_valid0 && valid0) {
        valid0 = false;
        passing0 = [passing0, 3];
      } else {
        if (_valid0) {
          valid0 = true;
          passing0 = 3;
        }
        const _errs30 = errors;
        if (errors === _errs30) {
          if (data && typeof data == 'object' && !Array.isArray(data)) {
            let missing5;
            if (
              (data.kind === undefined && (missing5 = 'kind')) ||
              (data.data === undefined && (missing5 = 'data'))
            ) {
              const err23 = {
                instancePath,
                schemaPath: '#/oneOf/4/required',
                keyword: 'required',
                params: { missingProperty: missing5 },
                message: "must have required property '" + missing5 + "'",
              };
              if (vErrors === null) {
                vErrors = [err23];
              } else {
                vErrors.push(err23);
              }
              errors++;
            } else {
              if (data.data !== undefined) {
                let data11 = data.data;
                const _errs32 = errors;
                const _errs33 = errors;
                if (errors === _errs33) {
                  if (
                    data11 &&
                    typeof data11 == 'object' &&
                    !Array.isArray(data11)
                  ) {
                    let missing6;
                    if (
                      (data11.supportFolders === undefined &&
                        (missing6 = 'supportFolders')) ||
                      (data11.complete === undefined && (missing6 = 'complete'))
                    ) {
                      const err24 = {
                        instancePath: instancePath + '/data',
                        schemaPath: '#/definitions/UninstallReview/required',
                        keyword: 'required',
                        params: { missingProperty: missing6 },
                        message:
                          "must have required property '" + missing6 + "'",
                      };
                      if (vErrors === null) {
                        vErrors = [err24];
                      } else {
                        vErrors.push(err24);
                      }
                      errors++;
                    } else {
                      const _errs35 = errors;
                      for (const key1 in data11) {
                        if (!(
                          key1 === 'complete' || key1 === 'supportFolders'
                        )) {
                          const err25 = {
                            instancePath: instancePath + '/data',
                            schemaPath:
                              '#/definitions/UninstallReview/additionalProperties',
                            keyword: 'additionalProperties',
                            params: { additionalProperty: key1 },
                            message: 'must NOT have additional properties',
                          };
                          if (vErrors === null) {
                            vErrors = [err25];
                          } else {
                            vErrors.push(err25);
                          }
                          errors++;
                          break;
                        }
                      }
                      if (_errs35 === errors) {
                        if (data11.complete !== undefined) {
                          const _errs36 = errors;
                          if (typeof data11.complete !== 'boolean') {
                            const err26 = {
                              instancePath: instancePath + '/data/complete',
                              schemaPath:
                                '#/definitions/UninstallReview/properties/complete/type',
                              keyword: 'type',
                              params: { type: 'boolean' },
                              message: 'must be boolean',
                            };
                            if (vErrors === null) {
                              vErrors = [err26];
                            } else {
                              vErrors.push(err26);
                            }
                            errors++;
                          }
                          var valid9 = _errs36 === errors;
                        } else {
                          var valid9 = true;
                        }
                        if (valid9) {
                          if (data11.supportFolders !== undefined) {
                            let data13 = data11.supportFolders;
                            const _errs38 = errors;
                            if (errors === _errs38) {
                              if (Array.isArray(data13)) {
                                var valid10 = true;
                                const len0 = data13.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  const _errs40 = errors;
                                  if (typeof data13[i0] !== 'string') {
                                    const err27 = {
                                      instancePath:
                                        instancePath +
                                        '/data/supportFolders/' +
                                        i0,
                                      schemaPath:
                                        '#/definitions/UninstallReview/properties/supportFolders/items/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err27];
                                    } else {
                                      vErrors.push(err27);
                                    }
                                    errors++;
                                  }
                                  var valid10 = _errs40 === errors;
                                  if (!valid10) {
                                    break;
                                  }
                                }
                              } else {
                                const err28 = {
                                  instancePath:
                                    instancePath + '/data/supportFolders',
                                  schemaPath:
                                    '#/definitions/UninstallReview/properties/supportFolders/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                };
                                if (vErrors === null) {
                                  vErrors = [err28];
                                } else {
                                  vErrors.push(err28);
                                }
                                errors++;
                              }
                            }
                            var valid9 = _errs38 === errors;
                          } else {
                            var valid9 = true;
                          }
                        }
                      }
                    }
                  } else {
                    const err29 = {
                      instancePath: instancePath + '/data',
                      schemaPath: '#/definitions/UninstallReview/type',
                      keyword: 'type',
                      params: { type: 'object' },
                      message: 'must be object',
                    };
                    if (vErrors === null) {
                      vErrors = [err29];
                    } else {
                      vErrors.push(err29);
                    }
                    errors++;
                  }
                }
                var valid7 = _errs32 === errors;
              } else {
                var valid7 = true;
              }
              if (valid7) {
                if (data.kind !== undefined) {
                  let data15 = data.kind;
                  const _errs42 = errors;
                  if (typeof data15 !== 'string') {
                    const err30 = {
                      instancePath: instancePath + '/kind',
                      schemaPath: '#/oneOf/4/properties/kind/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    };
                    if (vErrors === null) {
                      vErrors = [err30];
                    } else {
                      vErrors.push(err30);
                    }
                    errors++;
                  }
                  if ('uninstallReview' !== data15) {
                    const err31 = {
                      instancePath: instancePath + '/kind',
                      schemaPath: '#/oneOf/4/properties/kind/const',
                      keyword: 'const',
                      params: { allowedValue: 'uninstallReview' },
                      message: 'must be equal to constant',
                    };
                    if (vErrors === null) {
                      vErrors = [err31];
                    } else {
                      vErrors.push(err31);
                    }
                    errors++;
                  }
                  var valid7 = _errs42 === errors;
                } else {
                  var valid7 = true;
                }
              }
            }
          } else {
            const err32 = {
              instancePath,
              schemaPath: '#/oneOf/4/type',
              keyword: 'type',
              params: { type: 'object' },
              message: 'must be object',
            };
            if (vErrors === null) {
              vErrors = [err32];
            } else {
              vErrors.push(err32);
            }
            errors++;
          }
        }
        var _valid0 = _errs30 === errors;
        if (_valid0 && valid0) {
          valid0 = false;
          passing0 = [passing0, 4];
        } else {
          if (_valid0) {
            valid0 = true;
            passing0 = 4;
          }
          const _errs44 = errors;
          if (errors === _errs44) {
            if (data && typeof data == 'object' && !Array.isArray(data)) {
              let missing7;
              if (
                (data.kind === undefined && (missing7 = 'kind')) ||
                (data.data === undefined && (missing7 = 'data'))
              ) {
                const err33 = {
                  instancePath,
                  schemaPath: '#/oneOf/5/required',
                  keyword: 'required',
                  params: { missingProperty: missing7 },
                  message: "must have required property '" + missing7 + "'",
                };
                if (vErrors === null) {
                  vErrors = [err33];
                } else {
                  vErrors.push(err33);
                }
                errors++;
              } else {
                if (data.data !== undefined) {
                  const _errs46 = errors;
                  if (typeof data.data !== 'boolean') {
                    const err34 = {
                      instancePath: instancePath + '/data',
                      schemaPath: '#/oneOf/5/properties/data/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    };
                    if (vErrors === null) {
                      vErrors = [err34];
                    } else {
                      vErrors.push(err34);
                    }
                    errors++;
                  }
                  var valid11 = _errs46 === errors;
                } else {
                  var valid11 = true;
                }
                if (valid11) {
                  if (data.kind !== undefined) {
                    let data17 = data.kind;
                    const _errs48 = errors;
                    if (typeof data17 !== 'string') {
                      const err35 = {
                        instancePath: instancePath + '/kind',
                        schemaPath: '#/oneOf/5/properties/kind/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      };
                      if (vErrors === null) {
                        vErrors = [err35];
                      } else {
                        vErrors.push(err35);
                      }
                      errors++;
                    }
                    if ('nativeUninstall' !== data17) {
                      const err36 = {
                        instancePath: instancePath + '/kind',
                        schemaPath: '#/oneOf/5/properties/kind/const',
                        keyword: 'const',
                        params: { allowedValue: 'nativeUninstall' },
                        message: 'must be equal to constant',
                      };
                      if (vErrors === null) {
                        vErrors = [err36];
                      } else {
                        vErrors.push(err36);
                      }
                      errors++;
                    }
                    var valid11 = _errs48 === errors;
                  } else {
                    var valid11 = true;
                  }
                }
              }
            } else {
              const err37 = {
                instancePath,
                schemaPath: '#/oneOf/5/type',
                keyword: 'type',
                params: { type: 'object' },
                message: 'must be object',
              };
              if (vErrors === null) {
                vErrors = [err37];
              } else {
                vErrors.push(err37);
              }
              errors++;
            }
          }
          var _valid0 = _errs44 === errors;
          if (_valid0 && valid0) {
            valid0 = false;
            passing0 = [passing0, 5];
          } else {
            if (_valid0) {
              valid0 = true;
              passing0 = 5;
            }
            const _errs50 = errors;
            if (errors === _errs50) {
              if (data && typeof data == 'object' && !Array.isArray(data)) {
                let missing8;
                if (
                  (data.kind === undefined && (missing8 = 'kind')) ||
                  (data.data === undefined && (missing8 = 'data'))
                ) {
                  const err38 = {
                    instancePath,
                    schemaPath: '#/oneOf/6/required',
                    keyword: 'required',
                    params: { missingProperty: missing8 },
                    message: "must have required property '" + missing8 + "'",
                  };
                  if (vErrors === null) {
                    vErrors = [err38];
                  } else {
                    vErrors.push(err38);
                  }
                  errors++;
                } else {
                  if (data.data !== undefined) {
                    const _errs52 = errors;
                    if (typeof data.data !== 'boolean') {
                      const err39 = {
                        instancePath: instancePath + '/data',
                        schemaPath: '#/oneOf/6/properties/data/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      };
                      if (vErrors === null) {
                        vErrors = [err39];
                      } else {
                        vErrors.push(err39);
                      }
                      errors++;
                    }
                    var valid12 = _errs52 === errors;
                  } else {
                    var valid12 = true;
                  }
                  if (valid12) {
                    if (data.kind !== undefined) {
                      let data19 = data.kind;
                      const _errs54 = errors;
                      if (typeof data19 !== 'string') {
                        const err40 = {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/oneOf/6/properties/kind/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        };
                        if (vErrors === null) {
                          vErrors = [err40];
                        } else {
                          vErrors.push(err40);
                        }
                        errors++;
                      }
                      if ('openStorageSettings' !== data19) {
                        const err41 = {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/oneOf/6/properties/kind/const',
                          keyword: 'const',
                          params: { allowedValue: 'openStorageSettings' },
                          message: 'must be equal to constant',
                        };
                        if (vErrors === null) {
                          vErrors = [err41];
                        } else {
                          vErrors.push(err41);
                        }
                        errors++;
                      }
                      var valid12 = _errs54 === errors;
                    } else {
                      var valid12 = true;
                    }
                  }
                }
              } else {
                const err42 = {
                  instancePath,
                  schemaPath: '#/oneOf/6/type',
                  keyword: 'type',
                  params: { type: 'object' },
                  message: 'must be object',
                };
                if (vErrors === null) {
                  vErrors = [err42];
                } else {
                  vErrors.push(err42);
                }
                errors++;
              }
            }
            var _valid0 = _errs50 === errors;
            if (_valid0 && valid0) {
              valid0 = false;
              passing0 = [passing0, 6];
            } else {
              if (_valid0) {
                valid0 = true;
                passing0 = 6;
              }
              const _errs56 = errors;
              if (errors === _errs56) {
                if (data && typeof data == 'object' && !Array.isArray(data)) {
                  let missing9;
                  if (
                    (data.kind === undefined && (missing9 = 'kind')) ||
                    (data.data === undefined && (missing9 = 'data'))
                  ) {
                    const err43 = {
                      instancePath,
                      schemaPath: '#/oneOf/7/required',
                      keyword: 'required',
                      params: { missingProperty: missing9 },
                      message: "must have required property '" + missing9 + "'",
                    };
                    if (vErrors === null) {
                      vErrors = [err43];
                    } else {
                      vErrors.push(err43);
                    }
                    errors++;
                  } else {
                    if (data.data !== undefined) {
                      const _errs58 = errors;
                      if (typeof data.data !== 'boolean') {
                        const err44 = {
                          instancePath: instancePath + '/data',
                          schemaPath: '#/oneOf/7/properties/data/type',
                          keyword: 'type',
                          params: { type: 'boolean' },
                          message: 'must be boolean',
                        };
                        if (vErrors === null) {
                          vErrors = [err44];
                        } else {
                          vErrors.push(err44);
                        }
                        errors++;
                      }
                      var valid13 = _errs58 === errors;
                    } else {
                      var valid13 = true;
                    }
                    if (valid13) {
                      if (data.kind !== undefined) {
                        let data21 = data.kind;
                        const _errs60 = errors;
                        if (typeof data21 !== 'string') {
                          const err45 = {
                            instancePath: instancePath + '/kind',
                            schemaPath: '#/oneOf/7/properties/kind/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          };
                          if (vErrors === null) {
                            vErrors = [err45];
                          } else {
                            vErrors.push(err45);
                          }
                          errors++;
                        }
                        if ('openSnapshotTools' !== data21) {
                          const err46 = {
                            instancePath: instancePath + '/kind',
                            schemaPath: '#/oneOf/7/properties/kind/const',
                            keyword: 'const',
                            params: { allowedValue: 'openSnapshotTools' },
                            message: 'must be equal to constant',
                          };
                          if (vErrors === null) {
                            vErrors = [err46];
                          } else {
                            vErrors.push(err46);
                          }
                          errors++;
                        }
                        var valid13 = _errs60 === errors;
                      } else {
                        var valid13 = true;
                      }
                    }
                  }
                } else {
                  const err47 = {
                    instancePath,
                    schemaPath: '#/oneOf/7/type',
                    keyword: 'type',
                    params: { type: 'object' },
                    message: 'must be object',
                  };
                  if (vErrors === null) {
                    vErrors = [err47];
                  } else {
                    vErrors.push(err47);
                  }
                  errors++;
                }
              }
              var _valid0 = _errs56 === errors;
              if (_valid0 && valid0) {
                valid0 = false;
                passing0 = [passing0, 7];
              } else {
                if (_valid0) {
                  valid0 = true;
                  passing0 = 7;
                }
                const _errs62 = errors;
                if (errors === _errs62) {
                  if (data && typeof data == 'object' && !Array.isArray(data)) {
                    let missing10;
                    if (
                      (data.kind === undefined && (missing10 = 'kind')) ||
                      (data.data === undefined && (missing10 = 'data'))
                    ) {
                      const err48 = {
                        instancePath,
                        schemaPath: '#/oneOf/8/required',
                        keyword: 'required',
                        params: { missingProperty: missing10 },
                        message:
                          "must have required property '" + missing10 + "'",
                      };
                      if (vErrors === null) {
                        vErrors = [err48];
                      } else {
                        vErrors.push(err48);
                      }
                      errors++;
                    } else {
                      if (data.data !== undefined) {
                        const _errs64 = errors;
                        if (typeof data.data !== 'boolean') {
                          const err49 = {
                            instancePath: instancePath + '/data',
                            schemaPath: '#/oneOf/8/properties/data/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          };
                          if (vErrors === null) {
                            vErrors = [err49];
                          } else {
                            vErrors.push(err49);
                          }
                          errors++;
                        }
                        var valid14 = _errs64 === errors;
                      } else {
                        var valid14 = true;
                      }
                      if (valid14) {
                        if (data.kind !== undefined) {
                          let data23 = data.kind;
                          const _errs66 = errors;
                          if (typeof data23 !== 'string') {
                            const err50 = {
                              instancePath: instancePath + '/kind',
                              schemaPath: '#/oneOf/8/properties/kind/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            };
                            if (vErrors === null) {
                              vErrors = [err50];
                            } else {
                              vErrors.push(err50);
                            }
                            errors++;
                          }
                          if ('openBackupSettings' !== data23) {
                            const err51 = {
                              instancePath: instancePath + '/kind',
                              schemaPath: '#/oneOf/8/properties/kind/const',
                              keyword: 'const',
                              params: { allowedValue: 'openBackupSettings' },
                              message: 'must be equal to constant',
                            };
                            if (vErrors === null) {
                              vErrors = [err51];
                            } else {
                              vErrors.push(err51);
                            }
                            errors++;
                          }
                          var valid14 = _errs66 === errors;
                        } else {
                          var valid14 = true;
                        }
                      }
                    }
                  } else {
                    const err52 = {
                      instancePath,
                      schemaPath: '#/oneOf/8/type',
                      keyword: 'type',
                      params: { type: 'object' },
                      message: 'must be object',
                    };
                    if (vErrors === null) {
                      vErrors = [err52];
                    } else {
                      vErrors.push(err52);
                    }
                    errors++;
                  }
                }
                var _valid0 = _errs62 === errors;
                if (_valid0 && valid0) {
                  valid0 = false;
                  passing0 = [passing0, 8];
                } else {
                  if (_valid0) {
                    valid0 = true;
                    passing0 = 8;
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  if (!valid0) {
    const err53 = {
      instancePath,
      schemaPath: '#/oneOf',
      keyword: 'oneOf',
      params: { passingSchemas: passing0 },
      message: 'must match exactly one schema in oneOf',
    };
    if (vErrors === null) {
      vErrors = [err53];
    } else {
      vErrors.push(err53);
    }
    errors++;
    validate10.errors = vErrors;
    return false;
  } else {
    errors = _errs0;
    if (vErrors !== null) {
      if (_errs0) {
        vErrors.length = _errs0;
      } else {
        vErrors = null;
      }
    }
  }
  validate10.errors = vErrors;
  return errors === 0;
}
export const validateArchive = validate17;
const schema22 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ArchivePage',
  type: 'object',
  properties: {
    count: { type: 'integer', format: 'uint', minimum: 0 },
    entries: { type: 'array', items: { $ref: '#/definitions/ArchiveEntry' } },
    excerpt: { type: ['string', 'null'] },
    offset: { type: 'integer', format: 'uint', minimum: 0 },
    output: { type: ['string', 'null'] },
    parent: { type: 'string' },
    picture: { type: ['string', 'null'] },
    scan: { type: 'string' },
    total: { type: 'string' },
  },
  additionalProperties: false,
  required: ['scan', 'parent', 'count', 'offset', 'total', 'entries'],
  definitions: {
    ArchiveEntry: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        directory: { type: 'boolean' },
        path: { type: 'string' },
      },
      additionalProperties: false,
      required: ['path', 'directory', 'bytes'],
    },
  },
};
const schema23 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    directory: { type: 'boolean' },
    path: { type: 'string' },
  },
  additionalProperties: false,
  required: ['path', 'directory', 'bytes'],
};
function validate17(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.scan === undefined && (missing0 = 'scan')) ||
        (data.parent === undefined && (missing0 = 'parent')) ||
        (data.count === undefined && (missing0 = 'count')) ||
        (data.offset === undefined && (missing0 = 'offset')) ||
        (data.total === undefined && (missing0 = 'total')) ||
        (data.entries === undefined && (missing0 = 'entries'))
      ) {
        validate17.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema22.properties, key0)) {
            validate17.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.count !== undefined) {
            let data0 = data.count;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate17.errors = [
                {
                  instancePath: instancePath + '/count',
                  schemaPath: '#/properties/count/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 < 0 || isNaN(data0)) {
                  validate17.errors = [
                    {
                      instancePath: instancePath + '/count',
                      schemaPath: '#/properties/count/minimum',
                      keyword: 'minimum',
                      params: { comparison: '>=', limit: 0 },
                      message: 'must be >= 0',
                    },
                  ];
                  return false;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.entries !== undefined) {
              let data1 = data.entries;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    let data2 = data1[i0];
                    const _errs6 = errors;
                    const _errs7 = errors;
                    if (errors === _errs7) {
                      if (
                        data2 &&
                        typeof data2 == 'object' &&
                        !Array.isArray(data2)
                      ) {
                        let missing1;
                        if (
                          (data2.path === undefined && (missing1 = 'path')) ||
                          (data2.directory === undefined &&
                            (missing1 = 'directory')) ||
                          (data2.bytes === undefined && (missing1 = 'bytes'))
                        ) {
                          validate17.errors = [
                            {
                              instancePath: instancePath + '/entries/' + i0,
                              schemaPath: '#/definitions/ArchiveEntry/required',
                              keyword: 'required',
                              params: { missingProperty: missing1 },
                              message:
                                "must have required property '" +
                                missing1 +
                                "'",
                            },
                          ];
                          return false;
                        } else {
                          const _errs9 = errors;
                          for (const key1 in data2) {
                            if (!(
                              key1 === 'bytes' ||
                              key1 === 'directory' ||
                              key1 === 'path'
                            )) {
                              validate17.errors = [
                                {
                                  instancePath: instancePath + '/entries/' + i0,
                                  schemaPath:
                                    '#/definitions/ArchiveEntry/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key1 },
                                  message:
                                    'must NOT have additional properties',
                                },
                              ];
                              return false;
                              break;
                            }
                          }
                          if (_errs9 === errors) {
                            if (data2.bytes !== undefined) {
                              const _errs10 = errors;
                              if (typeof data2.bytes !== 'string') {
                                validate17.errors = [
                                  {
                                    instancePath:
                                      instancePath +
                                      '/entries/' +
                                      i0 +
                                      '/bytes',
                                    schemaPath:
                                      '#/definitions/ArchiveEntry/properties/bytes/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid3 = _errs10 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data2.directory !== undefined) {
                                const _errs12 = errors;
                                if (typeof data2.directory !== 'boolean') {
                                  validate17.errors = [
                                    {
                                      instancePath:
                                        instancePath +
                                        '/entries/' +
                                        i0 +
                                        '/directory',
                                      schemaPath:
                                        '#/definitions/ArchiveEntry/properties/directory/type',
                                      keyword: 'type',
                                      params: { type: 'boolean' },
                                      message: 'must be boolean',
                                    },
                                  ];
                                  return false;
                                }
                                var valid3 = _errs12 === errors;
                              } else {
                                var valid3 = true;
                              }
                              if (valid3) {
                                if (data2.path !== undefined) {
                                  const _errs14 = errors;
                                  if (typeof data2.path !== 'string') {
                                    validate17.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/entries/' +
                                          i0 +
                                          '/path',
                                        schemaPath:
                                          '#/definitions/ArchiveEntry/properties/path/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid3 = _errs14 === errors;
                                } else {
                                  var valid3 = true;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        validate17.errors = [
                          {
                            instancePath: instancePath + '/entries/' + i0,
                            schemaPath: '#/definitions/ArchiveEntry/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate17.errors = [
                    {
                      instancePath: instancePath + '/entries',
                      schemaPath: '#/properties/entries/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.excerpt !== undefined) {
                let data6 = data.excerpt;
                const _errs16 = errors;
                if (typeof data6 !== 'string' && data6 !== null) {
                  validate17.errors = [
                    {
                      instancePath: instancePath + '/excerpt',
                      schemaPath: '#/properties/excerpt/type',
                      keyword: 'type',
                      params: { type: schema22.properties.excerpt.type },
                      message: 'must be string,null',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs16 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.offset !== undefined) {
                  let data7 = data.offset;
                  const _errs18 = errors;
                  if (!(
                    typeof data7 == 'number' &&
                    !(data7 % 1) &&
                    !isNaN(data7)
                  )) {
                    validate17.errors = [
                      {
                        instancePath: instancePath + '/offset',
                        schemaPath: '#/properties/offset/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs18) {
                    if (typeof data7 == 'number') {
                      if (data7 < 0 || isNaN(data7)) {
                        validate17.errors = [
                          {
                            instancePath: instancePath + '/offset',
                            schemaPath: '#/properties/offset/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.output !== undefined) {
                    let data8 = data.output;
                    const _errs20 = errors;
                    if (typeof data8 !== 'string' && data8 !== null) {
                      validate17.errors = [
                        {
                          instancePath: instancePath + '/output',
                          schemaPath: '#/properties/output/type',
                          keyword: 'type',
                          params: { type: schema22.properties.output.type },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs20 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.parent !== undefined) {
                      const _errs22 = errors;
                      if (typeof data.parent !== 'string') {
                        validate17.errors = [
                          {
                            instancePath: instancePath + '/parent',
                            schemaPath: '#/properties/parent/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs22 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.picture !== undefined) {
                        let data10 = data.picture;
                        const _errs24 = errors;
                        if (typeof data10 !== 'string' && data10 !== null) {
                          validate17.errors = [
                            {
                              instancePath: instancePath + '/picture',
                              schemaPath: '#/properties/picture/type',
                              keyword: 'type',
                              params: {
                                type: schema22.properties.picture.type,
                              },
                              message: 'must be string,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs24 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.scan !== undefined) {
                          const _errs26 = errors;
                          if (typeof data.scan !== 'string') {
                            validate17.errors = [
                              {
                                instancePath: instancePath + '/scan',
                                schemaPath: '#/properties/scan/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs26 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.total !== undefined) {
                            const _errs28 = errors;
                            if (typeof data.total !== 'string') {
                              validate17.errors = [
                                {
                                  instancePath: instancePath + '/total',
                                  schemaPath: '#/properties/total/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs28 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate17.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate17.errors = vErrors;
  return errors === 0;
}
export const validateSearch = validate18;
const schema24 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'SearchPage',
  type: 'object',
  properties: {
    changed: { type: 'integer', format: 'uint64', minimum: 0 },
    hits: { type: 'array', items: { $ref: '#/definitions/SearchHit' } },
    more: { type: 'boolean' },
    skipped: { type: 'integer', format: 'uint64', minimum: 0 },
    source: { type: 'string' },
    updated: { type: ['integer', 'null'], format: 'uint64', minimum: 0 },
    visited: { type: 'integer', format: 'uint64', minimum: 0 },
    watching: { type: 'boolean' },
  },
  additionalProperties: false,
  required: [
    'hits',
    'more',
    'visited',
    'skipped',
    'changed',
    'source',
    'watching',
  ],
  definitions: {
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    SearchHit: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        kind: { type: 'string' },
        modified: { type: ['integer', 'null'], format: 'uint64', minimum: 0 },
        parent: { $ref: '#/definitions/BrowsePath' },
        rating: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        relative: { type: 'string' },
      },
      additionalProperties: false,
      required: ['relative', 'parent', 'kind', 'bytes', 'rating'],
    },
  },
};
const schema25 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    kind: { type: 'string' },
    modified: { type: ['integer', 'null'], format: 'uint64', minimum: 0 },
    parent: { $ref: '#/definitions/BrowsePath' },
    rating: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    relative: { type: 'string' },
  },
  additionalProperties: false,
  required: ['relative', 'parent', 'kind', 'bytes', 'rating'],
};
const schema26 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
function validate19(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.relative === undefined && (missing0 = 'relative')) ||
        (data.parent === undefined && (missing0 = 'parent')) ||
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.bytes === undefined && (missing0 = 'bytes')) ||
        (data.rating === undefined && (missing0 = 'rating'))
      ) {
        validate19.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'bytes' ||
            key0 === 'kind' ||
            key0 === 'modified' ||
            key0 === 'parent' ||
            key0 === 'rating' ||
            key0 === 'relative'
          )) {
            validate19.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.bytes !== undefined) {
            const _errs2 = errors;
            if (typeof data.bytes !== 'string') {
              validate19.errors = [
                {
                  instancePath: instancePath + '/bytes',
                  schemaPath: '#/properties/bytes/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.kind !== undefined) {
              const _errs4 = errors;
              if (typeof data.kind !== 'string') {
                validate19.errors = [
                  {
                    instancePath: instancePath + '/kind',
                    schemaPath: '#/properties/kind/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.modified !== undefined) {
                let data2 = data.modified;
                const _errs6 = errors;
                if (
                  !(
                    typeof data2 == 'number' &&
                    !(data2 % 1) &&
                    !isNaN(data2)
                  ) &&
                  data2 !== null
                ) {
                  validate19.errors = [
                    {
                      instancePath: instancePath + '/modified',
                      schemaPath: '#/properties/modified/type',
                      keyword: 'type',
                      params: { type: schema25.properties.modified.type },
                      message: 'must be integer,null',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 < 0 || isNaN(data2)) {
                      validate19.errors = [
                        {
                          instancePath: instancePath + '/modified',
                          schemaPath: '#/properties/modified/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.parent !== undefined) {
                  let data3 = data.parent;
                  const _errs8 = errors;
                  const _errs10 = errors;
                  let valid2 = false;
                  let passing0 = null;
                  const _errs11 = errors;
                  if (errors === _errs11) {
                    if (
                      data3 &&
                      typeof data3 == 'object' &&
                      !Array.isArray(data3)
                    ) {
                      let missing1;
                      if (data3.Unix === undefined && (missing1 = 'Unix')) {
                        const err0 = {
                          instancePath: instancePath + '/parent',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/0/required',
                          keyword: 'required',
                          params: { missingProperty: missing1 },
                          message:
                            "must have required property '" + missing1 + "'",
                        };
                        if (vErrors === null) {
                          vErrors = [err0];
                        } else {
                          vErrors.push(err0);
                        }
                        errors++;
                      } else {
                        const _errs13 = errors;
                        for (const key1 in data3) {
                          if (!(key1 === 'Unix')) {
                            const err1 = {
                              instancePath: instancePath + '/parent',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                              keyword: 'additionalProperties',
                              params: { additionalProperty: key1 },
                              message: 'must NOT have additional properties',
                            };
                            if (vErrors === null) {
                              vErrors = [err1];
                            } else {
                              vErrors.push(err1);
                            }
                            errors++;
                            break;
                          }
                        }
                        if (_errs13 === errors) {
                          if (data3.Unix !== undefined) {
                            let data4 = data3.Unix;
                            const _errs14 = errors;
                            if (errors === _errs14) {
                              if (Array.isArray(data4)) {
                                var valid4 = true;
                                const len0 = data4.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  let data5 = data4[i0];
                                  const _errs16 = errors;
                                  if (!(
                                    typeof data5 == 'number' &&
                                    !(data5 % 1) &&
                                    !isNaN(data5)
                                  )) {
                                    const err2 = {
                                      instancePath:
                                        instancePath + '/parent/Unix/' + i0,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err2];
                                    } else {
                                      vErrors.push(err2);
                                    }
                                    errors++;
                                  }
                                  if (errors === _errs16) {
                                    if (typeof data5 == 'number') {
                                      if (data5 > 255 || isNaN(data5)) {
                                        const err3 = {
                                          instancePath:
                                            instancePath + '/parent/Unix/' + i0,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                          keyword: 'maximum',
                                          params: {
                                            comparison: '<=',
                                            limit: 255,
                                          },
                                          message: 'must be <= 255',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err3];
                                        } else {
                                          vErrors.push(err3);
                                        }
                                        errors++;
                                      } else {
                                        if (data5 < 0 || isNaN(data5)) {
                                          const err4 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Unix/' +
                                              i0,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                            keyword: 'minimum',
                                            params: {
                                              comparison: '>=',
                                              limit: 0,
                                            },
                                            message: 'must be >= 0',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err4];
                                          } else {
                                            vErrors.push(err4);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                  var valid4 = _errs16 === errors;
                                  if (!valid4) {
                                    break;
                                  }
                                }
                              } else {
                                const err5 = {
                                  instancePath: instancePath + '/parent/Unix',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                };
                                if (vErrors === null) {
                                  vErrors = [err5];
                                } else {
                                  vErrors.push(err5);
                                }
                                errors++;
                              }
                            }
                          }
                        }
                      }
                    } else {
                      const err6 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                        keyword: 'type',
                        params: { type: 'object' },
                        message: 'must be object',
                      };
                      if (vErrors === null) {
                        vErrors = [err6];
                      } else {
                        vErrors.push(err6);
                      }
                      errors++;
                    }
                  }
                  var _valid0 = _errs11 === errors;
                  if (_valid0) {
                    valid2 = true;
                    passing0 = 0;
                  }
                  const _errs18 = errors;
                  if (errors === _errs18) {
                    if (
                      data3 &&
                      typeof data3 == 'object' &&
                      !Array.isArray(data3)
                    ) {
                      let missing2;
                      if (
                        data3.Windows === undefined &&
                        (missing2 = 'Windows')
                      ) {
                        const err7 = {
                          instancePath: instancePath + '/parent',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/1/required',
                          keyword: 'required',
                          params: { missingProperty: missing2 },
                          message:
                            "must have required property '" + missing2 + "'",
                        };
                        if (vErrors === null) {
                          vErrors = [err7];
                        } else {
                          vErrors.push(err7);
                        }
                        errors++;
                      } else {
                        const _errs20 = errors;
                        for (const key2 in data3) {
                          if (!(key2 === 'Windows')) {
                            const err8 = {
                              instancePath: instancePath + '/parent',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                              keyword: 'additionalProperties',
                              params: { additionalProperty: key2 },
                              message: 'must NOT have additional properties',
                            };
                            if (vErrors === null) {
                              vErrors = [err8];
                            } else {
                              vErrors.push(err8);
                            }
                            errors++;
                            break;
                          }
                        }
                        if (_errs20 === errors) {
                          if (data3.Windows !== undefined) {
                            let data6 = data3.Windows;
                            const _errs21 = errors;
                            if (errors === _errs21) {
                              if (Array.isArray(data6)) {
                                var valid6 = true;
                                const len1 = data6.length;
                                for (let i1 = 0; i1 < len1; i1++) {
                                  let data7 = data6[i1];
                                  const _errs23 = errors;
                                  if (!(
                                    typeof data7 == 'number' &&
                                    !(data7 % 1) &&
                                    !isNaN(data7)
                                  )) {
                                    const err9 = {
                                      instancePath:
                                        instancePath + '/parent/Windows/' + i1,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err9];
                                    } else {
                                      vErrors.push(err9);
                                    }
                                    errors++;
                                  }
                                  if (errors === _errs23) {
                                    if (typeof data7 == 'number') {
                                      if (data7 > 65535 || isNaN(data7)) {
                                        const err10 = {
                                          instancePath:
                                            instancePath +
                                            '/parent/Windows/' +
                                            i1,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                          keyword: 'maximum',
                                          params: {
                                            comparison: '<=',
                                            limit: 65535,
                                          },
                                          message: 'must be <= 65535',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err10];
                                        } else {
                                          vErrors.push(err10);
                                        }
                                        errors++;
                                      } else {
                                        if (data7 < 0 || isNaN(data7)) {
                                          const err11 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Windows/' +
                                              i1,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                            keyword: 'minimum',
                                            params: {
                                              comparison: '>=',
                                              limit: 0,
                                            },
                                            message: 'must be >= 0',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err11];
                                          } else {
                                            vErrors.push(err11);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                  var valid6 = _errs23 === errors;
                                  if (!valid6) {
                                    break;
                                  }
                                }
                              } else {
                                const err12 = {
                                  instancePath:
                                    instancePath + '/parent/Windows',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                };
                                if (vErrors === null) {
                                  vErrors = [err12];
                                } else {
                                  vErrors.push(err12);
                                }
                                errors++;
                              }
                            }
                          }
                        }
                      }
                    } else {
                      const err13 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                        keyword: 'type',
                        params: { type: 'object' },
                        message: 'must be object',
                      };
                      if (vErrors === null) {
                        vErrors = [err13];
                      } else {
                        vErrors.push(err13);
                      }
                      errors++;
                    }
                  }
                  var _valid0 = _errs18 === errors;
                  if (_valid0 && valid2) {
                    valid2 = false;
                    passing0 = [passing0, 1];
                  } else {
                    if (_valid0) {
                      valid2 = true;
                      passing0 = 1;
                    }
                  }
                  if (!valid2) {
                    const err14 = {
                      instancePath: instancePath + '/parent',
                      schemaPath: '#/definitions/BrowsePath/oneOf',
                      keyword: 'oneOf',
                      params: { passingSchemas: passing0 },
                      message: 'must match exactly one schema in oneOf',
                    };
                    if (vErrors === null) {
                      vErrors = [err14];
                    } else {
                      vErrors.push(err14);
                    }
                    errors++;
                    validate19.errors = vErrors;
                    return false;
                  } else {
                    errors = _errs10;
                    if (vErrors !== null) {
                      if (_errs10) {
                        vErrors.length = _errs10;
                      } else {
                        vErrors = null;
                      }
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.rating !== undefined) {
                    let data8 = data.rating;
                    const _errs25 = errors;
                    if (!(
                      typeof data8 == 'number' &&
                      !(data8 % 1) &&
                      !isNaN(data8)
                    )) {
                      validate19.errors = [
                        {
                          instancePath: instancePath + '/rating',
                          schemaPath: '#/properties/rating/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs25) {
                      if (typeof data8 == 'number') {
                        if (data8 > 255 || isNaN(data8)) {
                          validate19.errors = [
                            {
                              instancePath: instancePath + '/rating',
                              schemaPath: '#/properties/rating/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 255 },
                              message: 'must be <= 255',
                            },
                          ];
                          return false;
                        } else {
                          if (data8 < 0 || isNaN(data8)) {
                            validate19.errors = [
                              {
                                instancePath: instancePath + '/rating',
                                schemaPath: '#/properties/rating/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs25 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.relative !== undefined) {
                      const _errs27 = errors;
                      if (typeof data.relative !== 'string') {
                        validate19.errors = [
                          {
                            instancePath: instancePath + '/relative',
                            schemaPath: '#/properties/relative/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs27 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate19.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate19.errors = vErrors;
  return errors === 0;
}
function validate18(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.hits === undefined && (missing0 = 'hits')) ||
        (data.more === undefined && (missing0 = 'more')) ||
        (data.visited === undefined && (missing0 = 'visited')) ||
        (data.skipped === undefined && (missing0 = 'skipped')) ||
        (data.changed === undefined && (missing0 = 'changed')) ||
        (data.source === undefined && (missing0 = 'source')) ||
        (data.watching === undefined && (missing0 = 'watching'))
      ) {
        validate18.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'changed' ||
            key0 === 'hits' ||
            key0 === 'more' ||
            key0 === 'skipped' ||
            key0 === 'source' ||
            key0 === 'updated' ||
            key0 === 'visited' ||
            key0 === 'watching'
          )) {
            validate18.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.changed !== undefined) {
            let data0 = data.changed;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate18.errors = [
                {
                  instancePath: instancePath + '/changed',
                  schemaPath: '#/properties/changed/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 < 0 || isNaN(data0)) {
                  validate18.errors = [
                    {
                      instancePath: instancePath + '/changed',
                      schemaPath: '#/properties/changed/minimum',
                      keyword: 'minimum',
                      params: { comparison: '>=', limit: 0 },
                      message: 'must be >= 0',
                    },
                  ];
                  return false;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.hits !== undefined) {
              let data1 = data.hits;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs6 = errors;
                    if (
                      !validate19(data1[i0], {
                        instancePath: instancePath + '/hits/' + i0,
                        parentData: data1,
                        parentDataProperty: i0,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate19.errors
                          : vErrors.concat(validate19.errors);
                      errors = vErrors.length;
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate18.errors = [
                    {
                      instancePath: instancePath + '/hits',
                      schemaPath: '#/properties/hits/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.more !== undefined) {
                const _errs7 = errors;
                if (typeof data.more !== 'boolean') {
                  validate18.errors = [
                    {
                      instancePath: instancePath + '/more',
                      schemaPath: '#/properties/more/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.skipped !== undefined) {
                  let data4 = data.skipped;
                  const _errs9 = errors;
                  if (!(
                    typeof data4 == 'number' &&
                    !(data4 % 1) &&
                    !isNaN(data4)
                  )) {
                    validate18.errors = [
                      {
                        instancePath: instancePath + '/skipped',
                        schemaPath: '#/properties/skipped/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs9) {
                    if (typeof data4 == 'number') {
                      if (data4 < 0 || isNaN(data4)) {
                        validate18.errors = [
                          {
                            instancePath: instancePath + '/skipped',
                            schemaPath: '#/properties/skipped/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.source !== undefined) {
                    const _errs11 = errors;
                    if (typeof data.source !== 'string') {
                      validate18.errors = [
                        {
                          instancePath: instancePath + '/source',
                          schemaPath: '#/properties/source/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.updated !== undefined) {
                      let data6 = data.updated;
                      const _errs13 = errors;
                      if (
                        !(
                          typeof data6 == 'number' &&
                          !(data6 % 1) &&
                          !isNaN(data6)
                        ) &&
                        data6 !== null
                      ) {
                        validate18.errors = [
                          {
                            instancePath: instancePath + '/updated',
                            schemaPath: '#/properties/updated/type',
                            keyword: 'type',
                            params: { type: schema24.properties.updated.type },
                            message: 'must be integer,null',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs13) {
                        if (typeof data6 == 'number') {
                          if (data6 < 0 || isNaN(data6)) {
                            validate18.errors = [
                              {
                                instancePath: instancePath + '/updated',
                                schemaPath: '#/properties/updated/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid0 = _errs13 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.visited !== undefined) {
                        let data7 = data.visited;
                        const _errs15 = errors;
                        if (!(
                          typeof data7 == 'number' &&
                          !(data7 % 1) &&
                          !isNaN(data7)
                        )) {
                          validate18.errors = [
                            {
                              instancePath: instancePath + '/visited',
                              schemaPath: '#/properties/visited/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs15) {
                          if (typeof data7 == 'number') {
                            if (data7 < 0 || isNaN(data7)) {
                              validate18.errors = [
                                {
                                  instancePath: instancePath + '/visited',
                                  schemaPath: '#/properties/visited/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                        var valid0 = _errs15 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.watching !== undefined) {
                          const _errs17 = errors;
                          if (typeof data.watching !== 'boolean') {
                            validate18.errors = [
                              {
                                instancePath: instancePath + '/watching',
                                schemaPath: '#/properties/watching/type',
                                keyword: 'type',
                                params: { type: 'boolean' },
                                message: 'must be boolean',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs17 === errors;
                        } else {
                          var valid0 = true;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate18.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate18.errors = vErrors;
  return errors === 0;
}
export const validateUsage = validate21;
const schema27 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageView',
  type: 'object',
  properties: {
    ages: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageCategoryView' },
    },
    catalogCount: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
    catalogPartial: { type: 'boolean', default: false },
    categories: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageCategoryView' },
    },
    childCount: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
    errors: { type: 'string' },
    estimatedReclaimable: { type: ['string', 'null'] },
    excluded: { type: 'string' },
    exclusionReasons: {
      type: 'object',
      additionalProperties: { type: 'string' },
      default: {},
    },
    files: { type: 'string' },
    finished: { type: 'boolean' },
    focus: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
    hardLinks: { type: 'string', default: '' },
    issues: { type: 'array', default: [], items: { type: 'string' } },
    jobId: { type: ['string', 'null'] },
    largest: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageNodeView' },
    },
    nodes: { type: 'array', items: { $ref: '#/definitions/UsageNodeView' } },
    observed: { type: 'string', default: '' },
    observedExcludedBytes: { type: 'string', default: '' },
    partial: { type: 'boolean' },
    permissionErrors: { type: 'string', default: '' },
    sharedClones: { type: 'string', default: '' },
    state: { type: 'string', default: '' },
    unknownIdentity: { type: 'string', default: '' },
    volumeIdentity: {
      description: 'Identity requested at the start of a whole-volume scan.',
      type: ['string', 'null'],
    },
  },
  additionalProperties: false,
  required: ['nodes', 'files', 'errors', 'excluded', 'partial', 'finished'],
  definitions: {
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    UsageCategoryView: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        files: { type: 'string' },
        name: { type: 'string' },
      },
      additionalProperties: false,
      required: ['name', 'bytes', 'files'],
    },
    UsageNodeView: {
      type: 'object',
      properties: {
        allocated: { type: ['string', 'null'] },
        bytes: { type: 'string' },
        directBytes: { type: 'string', default: '' },
        directories: { type: 'string', default: '' },
        files: { type: 'string', default: '' },
        id: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
        name: { type: 'string' },
        parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
        path: { $ref: '#/definitions/BrowsePath' },
      },
      additionalProperties: false,
      required: ['name', 'path', 'bytes'],
    },
  },
};
const schema28 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    files: { type: 'string' },
    name: { type: 'string' },
  },
  additionalProperties: false,
  required: ['name', 'bytes', 'files'],
};
const schema30 = {
  type: 'object',
  properties: {
    allocated: { type: ['string', 'null'] },
    bytes: { type: 'string' },
    directBytes: { type: 'string', default: '' },
    directories: { type: 'string', default: '' },
    files: { type: 'string', default: '' },
    id: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
    name: { type: 'string' },
    parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
    path: { $ref: '#/definitions/BrowsePath' },
  },
  additionalProperties: false,
  required: ['name', 'path', 'bytes'],
};
const schema31 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
function validate22(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.bytes === undefined && (missing0 = 'bytes'))
      ) {
        validate22.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema30.properties, key0)) {
            validate22.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.allocated !== undefined) {
            let data0 = data.allocated;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate22.errors = [
                {
                  instancePath: instancePath + '/allocated',
                  schemaPath: '#/properties/allocated/type',
                  keyword: 'type',
                  params: { type: schema30.properties.allocated.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bytes !== undefined) {
              const _errs4 = errors;
              if (typeof data.bytes !== 'string') {
                validate22.errors = [
                  {
                    instancePath: instancePath + '/bytes',
                    schemaPath: '#/properties/bytes/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.directBytes !== undefined) {
                const _errs6 = errors;
                if (typeof data.directBytes !== 'string') {
                  validate22.errors = [
                    {
                      instancePath: instancePath + '/directBytes',
                      schemaPath: '#/properties/directBytes/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.directories !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.directories !== 'string') {
                    validate22.errors = [
                      {
                        instancePath: instancePath + '/directories',
                        schemaPath: '#/properties/directories/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.files !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.files !== 'string') {
                      validate22.errors = [
                        {
                          instancePath: instancePath + '/files',
                          schemaPath: '#/properties/files/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.id !== undefined) {
                      let data5 = data.id;
                      const _errs12 = errors;
                      if (!(
                        typeof data5 == 'number' &&
                        !(data5 % 1) &&
                        !isNaN(data5)
                      )) {
                        validate22.errors = [
                          {
                            instancePath: instancePath + '/id',
                            schemaPath: '#/properties/id/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs12) {
                        if (typeof data5 == 'number') {
                          if (data5 < 0 || isNaN(data5)) {
                            validate22.errors = [
                              {
                                instancePath: instancePath + '/id',
                                schemaPath: '#/properties/id/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.name !== undefined) {
                        const _errs14 = errors;
                        if (typeof data.name !== 'string') {
                          validate22.errors = [
                            {
                              instancePath: instancePath + '/name',
                              schemaPath: '#/properties/name/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.parent !== undefined) {
                          let data7 = data.parent;
                          const _errs16 = errors;
                          if (
                            !(
                              typeof data7 == 'number' &&
                              !(data7 % 1) &&
                              !isNaN(data7)
                            ) &&
                            data7 !== null
                          ) {
                            validate22.errors = [
                              {
                                instancePath: instancePath + '/parent',
                                schemaPath: '#/properties/parent/type',
                                keyword: 'type',
                                params: {
                                  type: schema30.properties.parent.type,
                                },
                                message: 'must be integer,null',
                              },
                            ];
                            return false;
                          }
                          if (errors === _errs16) {
                            if (typeof data7 == 'number') {
                              if (data7 < 0 || isNaN(data7)) {
                                validate22.errors = [
                                  {
                                    instancePath: instancePath + '/parent',
                                    schemaPath: '#/properties/parent/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 0 },
                                    message: 'must be >= 0',
                                  },
                                ];
                                return false;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.path !== undefined) {
                            let data8 = data.path;
                            const _errs18 = errors;
                            const _errs20 = errors;
                            let valid2 = false;
                            let passing0 = null;
                            const _errs21 = errors;
                            if (errors === _errs21) {
                              if (
                                data8 &&
                                typeof data8 == 'object' &&
                                !Array.isArray(data8)
                              ) {
                                let missing1;
                                if (
                                  data8.Unix === undefined &&
                                  (missing1 = 'Unix')
                                ) {
                                  const err0 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/required',
                                    keyword: 'required',
                                    params: { missingProperty: missing1 },
                                    message:
                                      "must have required property '" +
                                      missing1 +
                                      "'",
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err0];
                                  } else {
                                    vErrors.push(err0);
                                  }
                                  errors++;
                                } else {
                                  const _errs23 = errors;
                                  for (const key1 in data8) {
                                    if (!(key1 === 'Unix')) {
                                      const err1 = {
                                        instancePath: instancePath + '/path',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                        keyword: 'additionalProperties',
                                        params: { additionalProperty: key1 },
                                        message:
                                          'must NOT have additional properties',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err1];
                                      } else {
                                        vErrors.push(err1);
                                      }
                                      errors++;
                                      break;
                                    }
                                  }
                                  if (_errs23 === errors) {
                                    if (data8.Unix !== undefined) {
                                      let data9 = data8.Unix;
                                      const _errs24 = errors;
                                      if (errors === _errs24) {
                                        if (Array.isArray(data9)) {
                                          var valid4 = true;
                                          const len0 = data9.length;
                                          for (let i0 = 0; i0 < len0; i0++) {
                                            let data10 = data9[i0];
                                            const _errs26 = errors;
                                            if (!(
                                              typeof data10 == 'number' &&
                                              !(data10 % 1) &&
                                              !isNaN(data10)
                                            )) {
                                              const err2 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Unix/' +
                                                  i0,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                                keyword: 'type',
                                                params: { type: 'integer' },
                                                message: 'must be integer',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err2];
                                              } else {
                                                vErrors.push(err2);
                                              }
                                              errors++;
                                            }
                                            if (errors === _errs26) {
                                              if (typeof data10 == 'number') {
                                                if (
                                                  data10 > 255 ||
                                                  isNaN(data10)
                                                ) {
                                                  const err3 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/path/Unix/' +
                                                      i0,
                                                    schemaPath:
                                                      '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                    keyword: 'maximum',
                                                    params: {
                                                      comparison: '<=',
                                                      limit: 255,
                                                    },
                                                    message: 'must be <= 255',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err3];
                                                  } else {
                                                    vErrors.push(err3);
                                                  }
                                                  errors++;
                                                } else {
                                                  if (
                                                    data10 < 0 ||
                                                    isNaN(data10)
                                                  ) {
                                                    const err4 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Unix/' +
                                                        i0,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                      keyword: 'minimum',
                                                      params: {
                                                        comparison: '>=',
                                                        limit: 0,
                                                      },
                                                      message: 'must be >= 0',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err4];
                                                    } else {
                                                      vErrors.push(err4);
                                                    }
                                                    errors++;
                                                  }
                                                }
                                              }
                                            }
                                            var valid4 = _errs26 === errors;
                                            if (!valid4) {
                                              break;
                                            }
                                          }
                                        } else {
                                          const err5 = {
                                            instancePath:
                                              instancePath + '/path/Unix',
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                            keyword: 'type',
                                            params: { type: 'array' },
                                            message: 'must be array',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err5];
                                          } else {
                                            vErrors.push(err5);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                }
                              } else {
                                const err6 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/type',
                                  keyword: 'type',
                                  params: { type: 'object' },
                                  message: 'must be object',
                                };
                                if (vErrors === null) {
                                  vErrors = [err6];
                                } else {
                                  vErrors.push(err6);
                                }
                                errors++;
                              }
                            }
                            var _valid0 = _errs21 === errors;
                            if (_valid0) {
                              valid2 = true;
                              passing0 = 0;
                            }
                            const _errs28 = errors;
                            if (errors === _errs28) {
                              if (
                                data8 &&
                                typeof data8 == 'object' &&
                                !Array.isArray(data8)
                              ) {
                                let missing2;
                                if (
                                  data8.Windows === undefined &&
                                  (missing2 = 'Windows')
                                ) {
                                  const err7 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/required',
                                    keyword: 'required',
                                    params: { missingProperty: missing2 },
                                    message:
                                      "must have required property '" +
                                      missing2 +
                                      "'",
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err7];
                                  } else {
                                    vErrors.push(err7);
                                  }
                                  errors++;
                                } else {
                                  const _errs30 = errors;
                                  for (const key2 in data8) {
                                    if (!(key2 === 'Windows')) {
                                      const err8 = {
                                        instancePath: instancePath + '/path',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                        keyword: 'additionalProperties',
                                        params: { additionalProperty: key2 },
                                        message:
                                          'must NOT have additional properties',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err8];
                                      } else {
                                        vErrors.push(err8);
                                      }
                                      errors++;
                                      break;
                                    }
                                  }
                                  if (_errs30 === errors) {
                                    if (data8.Windows !== undefined) {
                                      let data11 = data8.Windows;
                                      const _errs31 = errors;
                                      if (errors === _errs31) {
                                        if (Array.isArray(data11)) {
                                          var valid6 = true;
                                          const len1 = data11.length;
                                          for (let i1 = 0; i1 < len1; i1++) {
                                            let data12 = data11[i1];
                                            const _errs33 = errors;
                                            if (!(
                                              typeof data12 == 'number' &&
                                              !(data12 % 1) &&
                                              !isNaN(data12)
                                            )) {
                                              const err9 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Windows/' +
                                                  i1,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                                keyword: 'type',
                                                params: { type: 'integer' },
                                                message: 'must be integer',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err9];
                                              } else {
                                                vErrors.push(err9);
                                              }
                                              errors++;
                                            }
                                            if (errors === _errs33) {
                                              if (typeof data12 == 'number') {
                                                if (
                                                  data12 > 65535 ||
                                                  isNaN(data12)
                                                ) {
                                                  const err10 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/path/Windows/' +
                                                      i1,
                                                    schemaPath:
                                                      '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                    keyword: 'maximum',
                                                    params: {
                                                      comparison: '<=',
                                                      limit: 65535,
                                                    },
                                                    message: 'must be <= 65535',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err10];
                                                  } else {
                                                    vErrors.push(err10);
                                                  }
                                                  errors++;
                                                } else {
                                                  if (
                                                    data12 < 0 ||
                                                    isNaN(data12)
                                                  ) {
                                                    const err11 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Windows/' +
                                                        i1,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                      keyword: 'minimum',
                                                      params: {
                                                        comparison: '>=',
                                                        limit: 0,
                                                      },
                                                      message: 'must be >= 0',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err11];
                                                    } else {
                                                      vErrors.push(err11);
                                                    }
                                                    errors++;
                                                  }
                                                }
                                              }
                                            }
                                            var valid6 = _errs33 === errors;
                                            if (!valid6) {
                                              break;
                                            }
                                          }
                                        } else {
                                          const err12 = {
                                            instancePath:
                                              instancePath + '/path/Windows',
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                            keyword: 'type',
                                            params: { type: 'array' },
                                            message: 'must be array',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err12];
                                          } else {
                                            vErrors.push(err12);
                                          }
                                          errors++;
                                        }
                                      }
                                    }
                                  }
                                }
                              } else {
                                const err13 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/type',
                                  keyword: 'type',
                                  params: { type: 'object' },
                                  message: 'must be object',
                                };
                                if (vErrors === null) {
                                  vErrors = [err13];
                                } else {
                                  vErrors.push(err13);
                                }
                                errors++;
                              }
                            }
                            var _valid0 = _errs28 === errors;
                            if (_valid0 && valid2) {
                              valid2 = false;
                              passing0 = [passing0, 1];
                            } else {
                              if (_valid0) {
                                valid2 = true;
                                passing0 = 1;
                              }
                            }
                            if (!valid2) {
                              const err14 = {
                                instancePath: instancePath + '/path',
                                schemaPath: '#/definitions/BrowsePath/oneOf',
                                keyword: 'oneOf',
                                params: { passingSchemas: passing0 },
                                message:
                                  'must match exactly one schema in oneOf',
                              };
                              if (vErrors === null) {
                                vErrors = [err14];
                              } else {
                                vErrors.push(err14);
                              }
                              errors++;
                              validate22.errors = vErrors;
                              return false;
                            } else {
                              errors = _errs20;
                              if (vErrors !== null) {
                                if (_errs20) {
                                  vErrors.length = _errs20;
                                } else {
                                  vErrors = null;
                                }
                              }
                            }
                            var valid0 = _errs18 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate22.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate22.errors = vErrors;
  return errors === 0;
}
function validate21(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.nodes === undefined && (missing0 = 'nodes')) ||
        (data.files === undefined && (missing0 = 'files')) ||
        (data.errors === undefined && (missing0 = 'errors')) ||
        (data.excluded === undefined && (missing0 = 'excluded')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.finished === undefined && (missing0 = 'finished'))
      ) {
        validate21.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema27.properties, key0)) {
            validate21.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.ages !== undefined) {
            let data0 = data.ages;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  let data1 = data0[i0];
                  const _errs4 = errors;
                  const _errs5 = errors;
                  if (errors === _errs5) {
                    if (
                      data1 &&
                      typeof data1 == 'object' &&
                      !Array.isArray(data1)
                    ) {
                      let missing1;
                      if (
                        (data1.name === undefined && (missing1 = 'name')) ||
                        (data1.bytes === undefined && (missing1 = 'bytes')) ||
                        (data1.files === undefined && (missing1 = 'files'))
                      ) {
                        validate21.errors = [
                          {
                            instancePath: instancePath + '/ages/' + i0,
                            schemaPath:
                              '#/definitions/UsageCategoryView/required',
                            keyword: 'required',
                            params: { missingProperty: missing1 },
                            message:
                              "must have required property '" + missing1 + "'",
                          },
                        ];
                        return false;
                      } else {
                        const _errs7 = errors;
                        for (const key1 in data1) {
                          if (!(
                            key1 === 'bytes' ||
                            key1 === 'files' ||
                            key1 === 'name'
                          )) {
                            validate21.errors = [
                              {
                                instancePath: instancePath + '/ages/' + i0,
                                schemaPath:
                                  '#/definitions/UsageCategoryView/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key1 },
                                message: 'must NOT have additional properties',
                              },
                            ];
                            return false;
                            break;
                          }
                        }
                        if (_errs7 === errors) {
                          if (data1.bytes !== undefined) {
                            const _errs8 = errors;
                            if (typeof data1.bytes !== 'string') {
                              validate21.errors = [
                                {
                                  instancePath:
                                    instancePath + '/ages/' + i0 + '/bytes',
                                  schemaPath:
                                    '#/definitions/UsageCategoryView/properties/bytes/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid3 = _errs8 === errors;
                          } else {
                            var valid3 = true;
                          }
                          if (valid3) {
                            if (data1.files !== undefined) {
                              const _errs10 = errors;
                              if (typeof data1.files !== 'string') {
                                validate21.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/ages/' + i0 + '/files',
                                    schemaPath:
                                      '#/definitions/UsageCategoryView/properties/files/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid3 = _errs10 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data1.name !== undefined) {
                                const _errs12 = errors;
                                if (typeof data1.name !== 'string') {
                                  validate21.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/ages/' + i0 + '/name',
                                      schemaPath:
                                        '#/definitions/UsageCategoryView/properties/name/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    },
                                  ];
                                  return false;
                                }
                                var valid3 = _errs12 === errors;
                              } else {
                                var valid3 = true;
                              }
                            }
                          }
                        }
                      }
                    } else {
                      validate21.errors = [
                        {
                          instancePath: instancePath + '/ages/' + i0,
                          schemaPath: '#/definitions/UsageCategoryView/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate21.errors = [
                  {
                    instancePath: instancePath + '/ages',
                    schemaPath: '#/properties/ages/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.catalogCount !== undefined) {
              let data5 = data.catalogCount;
              const _errs14 = errors;
              if (!(
                typeof data5 == 'number' &&
                !(data5 % 1) &&
                !isNaN(data5)
              )) {
                validate21.errors = [
                  {
                    instancePath: instancePath + '/catalogCount',
                    schemaPath: '#/properties/catalogCount/type',
                    keyword: 'type',
                    params: { type: 'integer' },
                    message: 'must be integer',
                  },
                ];
                return false;
              }
              if (errors === _errs14) {
                if (typeof data5 == 'number') {
                  if (data5 < 0 || isNaN(data5)) {
                    validate21.errors = [
                      {
                        instancePath: instancePath + '/catalogCount',
                        schemaPath: '#/properties/catalogCount/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
              var valid0 = _errs14 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.catalogPartial !== undefined) {
                const _errs16 = errors;
                if (typeof data.catalogPartial !== 'boolean') {
                  validate21.errors = [
                    {
                      instancePath: instancePath + '/catalogPartial',
                      schemaPath: '#/properties/catalogPartial/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs16 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.categories !== undefined) {
                  let data7 = data.categories;
                  const _errs18 = errors;
                  if (errors === _errs18) {
                    if (Array.isArray(data7)) {
                      var valid4 = true;
                      const len1 = data7.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        let data8 = data7[i1];
                        const _errs20 = errors;
                        const _errs21 = errors;
                        if (errors === _errs21) {
                          if (
                            data8 &&
                            typeof data8 == 'object' &&
                            !Array.isArray(data8)
                          ) {
                            let missing2;
                            if (
                              (data8.name === undefined &&
                                (missing2 = 'name')) ||
                              (data8.bytes === undefined &&
                                (missing2 = 'bytes')) ||
                              (data8.files === undefined &&
                                (missing2 = 'files'))
                            ) {
                              validate21.errors = [
                                {
                                  instancePath:
                                    instancePath + '/categories/' + i1,
                                  schemaPath:
                                    '#/definitions/UsageCategoryView/required',
                                  keyword: 'required',
                                  params: { missingProperty: missing2 },
                                  message:
                                    "must have required property '" +
                                    missing2 +
                                    "'",
                                },
                              ];
                              return false;
                            } else {
                              const _errs23 = errors;
                              for (const key2 in data8) {
                                if (!(
                                  key2 === 'bytes' ||
                                  key2 === 'files' ||
                                  key2 === 'name'
                                )) {
                                  validate21.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/categories/' + i1,
                                      schemaPath:
                                        '#/definitions/UsageCategoryView/additionalProperties',
                                      keyword: 'additionalProperties',
                                      params: { additionalProperty: key2 },
                                      message:
                                        'must NOT have additional properties',
                                    },
                                  ];
                                  return false;
                                  break;
                                }
                              }
                              if (_errs23 === errors) {
                                if (data8.bytes !== undefined) {
                                  const _errs24 = errors;
                                  if (typeof data8.bytes !== 'string') {
                                    validate21.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/categories/' +
                                          i1 +
                                          '/bytes',
                                        schemaPath:
                                          '#/definitions/UsageCategoryView/properties/bytes/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid6 = _errs24 === errors;
                                } else {
                                  var valid6 = true;
                                }
                                if (valid6) {
                                  if (data8.files !== undefined) {
                                    const _errs26 = errors;
                                    if (typeof data8.files !== 'string') {
                                      validate21.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/categories/' +
                                            i1 +
                                            '/files',
                                          schemaPath:
                                            '#/definitions/UsageCategoryView/properties/files/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid6 = _errs26 === errors;
                                  } else {
                                    var valid6 = true;
                                  }
                                  if (valid6) {
                                    if (data8.name !== undefined) {
                                      const _errs28 = errors;
                                      if (typeof data8.name !== 'string') {
                                        validate21.errors = [
                                          {
                                            instancePath:
                                              instancePath +
                                              '/categories/' +
                                              i1 +
                                              '/name',
                                            schemaPath:
                                              '#/definitions/UsageCategoryView/properties/name/type',
                                            keyword: 'type',
                                            params: { type: 'string' },
                                            message: 'must be string',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid6 = _errs28 === errors;
                                    } else {
                                      var valid6 = true;
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            validate21.errors = [
                              {
                                instancePath:
                                  instancePath + '/categories/' + i1,
                                schemaPath:
                                  '#/definitions/UsageCategoryView/type',
                                keyword: 'type',
                                params: { type: 'object' },
                                message: 'must be object',
                              },
                            ];
                            return false;
                          }
                        }
                        var valid4 = _errs20 === errors;
                        if (!valid4) {
                          break;
                        }
                      }
                    } else {
                      validate21.errors = [
                        {
                          instancePath: instancePath + '/categories',
                          schemaPath: '#/properties/categories/type',
                          keyword: 'type',
                          params: { type: 'array' },
                          message: 'must be array',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.childCount !== undefined) {
                    let data12 = data.childCount;
                    const _errs30 = errors;
                    if (!(
                      typeof data12 == 'number' &&
                      !(data12 % 1) &&
                      !isNaN(data12)
                    )) {
                      validate21.errors = [
                        {
                          instancePath: instancePath + '/childCount',
                          schemaPath: '#/properties/childCount/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs30) {
                      if (typeof data12 == 'number') {
                        if (data12 < 0 || isNaN(data12)) {
                          validate21.errors = [
                            {
                              instancePath: instancePath + '/childCount',
                              schemaPath: '#/properties/childCount/minimum',
                              keyword: 'minimum',
                              params: { comparison: '>=', limit: 0 },
                              message: 'must be >= 0',
                            },
                          ];
                          return false;
                        }
                      }
                    }
                    var valid0 = _errs30 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.errors !== undefined) {
                      const _errs32 = errors;
                      if (typeof data.errors !== 'string') {
                        validate21.errors = [
                          {
                            instancePath: instancePath + '/errors',
                            schemaPath: '#/properties/errors/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs32 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.estimatedReclaimable !== undefined) {
                        let data14 = data.estimatedReclaimable;
                        const _errs34 = errors;
                        if (typeof data14 !== 'string' && data14 !== null) {
                          validate21.errors = [
                            {
                              instancePath:
                                instancePath + '/estimatedReclaimable',
                              schemaPath:
                                '#/properties/estimatedReclaimable/type',
                              keyword: 'type',
                              params: {
                                type: schema27.properties.estimatedReclaimable
                                  .type,
                              },
                              message: 'must be string,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs34 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.excluded !== undefined) {
                          const _errs36 = errors;
                          if (typeof data.excluded !== 'string') {
                            validate21.errors = [
                              {
                                instancePath: instancePath + '/excluded',
                                schemaPath: '#/properties/excluded/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs36 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.exclusionReasons !== undefined) {
                            let data16 = data.exclusionReasons;
                            const _errs38 = errors;
                            if (errors === _errs38) {
                              if (
                                data16 &&
                                typeof data16 == 'object' &&
                                !Array.isArray(data16)
                              ) {
                                for (const key3 in data16) {
                                  const _errs41 = errors;
                                  if (typeof data16[key3] !== 'string') {
                                    validate21.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/exclusionReasons/' +
                                          key3
                                            .replace(/~/g, '~0')
                                            .replace(/\//g, '~1'),
                                        schemaPath:
                                          '#/properties/exclusionReasons/additionalProperties/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid7 = _errs41 === errors;
                                  if (!valid7) {
                                    break;
                                  }
                                }
                              } else {
                                validate21.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/exclusionReasons',
                                    schemaPath:
                                      '#/properties/exclusionReasons/type',
                                    keyword: 'type',
                                    params: { type: 'object' },
                                    message: 'must be object',
                                  },
                                ];
                                return false;
                              }
                            }
                            var valid0 = _errs38 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.files !== undefined) {
                              const _errs43 = errors;
                              if (typeof data.files !== 'string') {
                                validate21.errors = [
                                  {
                                    instancePath: instancePath + '/files',
                                    schemaPath: '#/properties/files/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs43 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.finished !== undefined) {
                                const _errs45 = errors;
                                if (typeof data.finished !== 'boolean') {
                                  validate21.errors = [
                                    {
                                      instancePath: instancePath + '/finished',
                                      schemaPath: '#/properties/finished/type',
                                      keyword: 'type',
                                      params: { type: 'boolean' },
                                      message: 'must be boolean',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs45 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.focus !== undefined) {
                                  let data20 = data.focus;
                                  const _errs47 = errors;
                                  if (!(
                                    typeof data20 == 'number' &&
                                    !(data20 % 1) &&
                                    !isNaN(data20)
                                  )) {
                                    validate21.errors = [
                                      {
                                        instancePath: instancePath + '/focus',
                                        schemaPath: '#/properties/focus/type',
                                        keyword: 'type',
                                        params: { type: 'integer' },
                                        message: 'must be integer',
                                      },
                                    ];
                                    return false;
                                  }
                                  if (errors === _errs47) {
                                    if (typeof data20 == 'number') {
                                      if (data20 < 0 || isNaN(data20)) {
                                        validate21.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/focus',
                                            schemaPath:
                                              '#/properties/focus/minimum',
                                            keyword: 'minimum',
                                            params: {
                                              comparison: '>=',
                                              limit: 0,
                                            },
                                            message: 'must be >= 0',
                                          },
                                        ];
                                        return false;
                                      }
                                    }
                                  }
                                  var valid0 = _errs47 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.hardLinks !== undefined) {
                                    const _errs49 = errors;
                                    if (typeof data.hardLinks !== 'string') {
                                      validate21.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/hardLinks',
                                          schemaPath:
                                            '#/properties/hardLinks/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid0 = _errs49 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.issues !== undefined) {
                                      let data22 = data.issues;
                                      const _errs51 = errors;
                                      if (errors === _errs51) {
                                        if (Array.isArray(data22)) {
                                          var valid8 = true;
                                          const len2 = data22.length;
                                          for (let i2 = 0; i2 < len2; i2++) {
                                            const _errs53 = errors;
                                            if (
                                              typeof data22[i2] !== 'string'
                                            ) {
                                              validate21.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/issues/' +
                                                    i2,
                                                  schemaPath:
                                                    '#/properties/issues/items/type',
                                                  keyword: 'type',
                                                  params: { type: 'string' },
                                                  message: 'must be string',
                                                },
                                              ];
                                              return false;
                                            }
                                            var valid8 = _errs53 === errors;
                                            if (!valid8) {
                                              break;
                                            }
                                          }
                                        } else {
                                          validate21.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/issues',
                                              schemaPath:
                                                '#/properties/issues/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            },
                                          ];
                                          return false;
                                        }
                                      }
                                      var valid0 = _errs51 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (data.jobId !== undefined) {
                                        let data24 = data.jobId;
                                        const _errs55 = errors;
                                        if (
                                          typeof data24 !== 'string' &&
                                          data24 !== null
                                        ) {
                                          validate21.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/jobId',
                                              schemaPath:
                                                '#/properties/jobId/type',
                                              keyword: 'type',
                                              params: {
                                                type: schema27.properties.jobId
                                                  .type,
                                              },
                                              message: 'must be string,null',
                                            },
                                          ];
                                          return false;
                                        }
                                        var valid0 = _errs55 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (data.largest !== undefined) {
                                          let data25 = data.largest;
                                          const _errs57 = errors;
                                          if (errors === _errs57) {
                                            if (Array.isArray(data25)) {
                                              var valid9 = true;
                                              const len3 = data25.length;
                                              for (
                                                let i3 = 0;
                                                i3 < len3;
                                                i3++
                                              ) {
                                                const _errs59 = errors;
                                                if (
                                                  !validate22(data25[i3], {
                                                    instancePath:
                                                      instancePath +
                                                      '/largest/' +
                                                      i3,
                                                    parentData: data25,
                                                    parentDataProperty: i3,
                                                    rootData,
                                                  })
                                                ) {
                                                  vErrors =
                                                    vErrors === null
                                                      ? validate22.errors
                                                      : vErrors.concat(
                                                          validate22.errors,
                                                        );
                                                  errors = vErrors.length;
                                                }
                                                var valid9 = _errs59 === errors;
                                                if (!valid9) {
                                                  break;
                                                }
                                              }
                                            } else {
                                              validate21.errors = [
                                                {
                                                  instancePath:
                                                    instancePath + '/largest',
                                                  schemaPath:
                                                    '#/properties/largest/type',
                                                  keyword: 'type',
                                                  params: { type: 'array' },
                                                  message: 'must be array',
                                                },
                                              ];
                                              return false;
                                            }
                                          }
                                          var valid0 = _errs57 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                        if (valid0) {
                                          if (data.nodes !== undefined) {
                                            let data27 = data.nodes;
                                            const _errs60 = errors;
                                            if (errors === _errs60) {
                                              if (Array.isArray(data27)) {
                                                var valid10 = true;
                                                const len4 = data27.length;
                                                for (
                                                  let i4 = 0;
                                                  i4 < len4;
                                                  i4++
                                                ) {
                                                  const _errs62 = errors;
                                                  if (
                                                    !validate22(data27[i4], {
                                                      instancePath:
                                                        instancePath +
                                                        '/nodes/' +
                                                        i4,
                                                      parentData: data27,
                                                      parentDataProperty: i4,
                                                      rootData,
                                                    })
                                                  ) {
                                                    vErrors =
                                                      vErrors === null
                                                        ? validate22.errors
                                                        : vErrors.concat(
                                                            validate22.errors,
                                                          );
                                                    errors = vErrors.length;
                                                  }
                                                  var valid10 =
                                                    _errs62 === errors;
                                                  if (!valid10) {
                                                    break;
                                                  }
                                                }
                                              } else {
                                                validate21.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath + '/nodes',
                                                    schemaPath:
                                                      '#/properties/nodes/type',
                                                    keyword: 'type',
                                                    params: { type: 'array' },
                                                    message: 'must be array',
                                                  },
                                                ];
                                                return false;
                                              }
                                            }
                                            var valid0 = _errs60 === errors;
                                          } else {
                                            var valid0 = true;
                                          }
                                          if (valid0) {
                                            if (data.observed !== undefined) {
                                              const _errs63 = errors;
                                              if (
                                                typeof data.observed !==
                                                'string'
                                              ) {
                                                validate21.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath +
                                                      '/observed',
                                                    schemaPath:
                                                      '#/properties/observed/type',
                                                    keyword: 'type',
                                                    params: { type: 'string' },
                                                    message: 'must be string',
                                                  },
                                                ];
                                                return false;
                                              }
                                              var valid0 = _errs63 === errors;
                                            } else {
                                              var valid0 = true;
                                            }
                                            if (valid0) {
                                              if (
                                                data.observedExcludedBytes !==
                                                undefined
                                              ) {
                                                const _errs65 = errors;
                                                if (
                                                  typeof data.observedExcludedBytes !==
                                                  'string'
                                                ) {
                                                  validate21.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath +
                                                        '/observedExcludedBytes',
                                                      schemaPath:
                                                        '#/properties/observedExcludedBytes/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: 'string',
                                                      },
                                                      message: 'must be string',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                                var valid0 = _errs65 === errors;
                                              } else {
                                                var valid0 = true;
                                              }
                                              if (valid0) {
                                                if (
                                                  data.partial !== undefined
                                                ) {
                                                  const _errs67 = errors;
                                                  if (
                                                    typeof data.partial !==
                                                    'boolean'
                                                  ) {
                                                    validate21.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/partial',
                                                        schemaPath:
                                                          '#/properties/partial/type',
                                                        keyword: 'type',
                                                        params: {
                                                          type: 'boolean',
                                                        },
                                                        message:
                                                          'must be boolean',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                  var valid0 =
                                                    _errs67 === errors;
                                                } else {
                                                  var valid0 = true;
                                                }
                                                if (valid0) {
                                                  if (
                                                    data.permissionErrors !==
                                                    undefined
                                                  ) {
                                                    const _errs69 = errors;
                                                    if (
                                                      typeof data.permissionErrors !==
                                                      'string'
                                                    ) {
                                                      validate21.errors = [
                                                        {
                                                          instancePath:
                                                            instancePath +
                                                            '/permissionErrors',
                                                          schemaPath:
                                                            '#/properties/permissionErrors/type',
                                                          keyword: 'type',
                                                          params: {
                                                            type: 'string',
                                                          },
                                                          message:
                                                            'must be string',
                                                        },
                                                      ];
                                                      return false;
                                                    }
                                                    var valid0 =
                                                      _errs69 === errors;
                                                  } else {
                                                    var valid0 = true;
                                                  }
                                                  if (valid0) {
                                                    if (
                                                      data.sharedClones !==
                                                      undefined
                                                    ) {
                                                      const _errs71 = errors;
                                                      if (
                                                        typeof data.sharedClones !==
                                                        'string'
                                                      ) {
                                                        validate21.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/sharedClones',
                                                            schemaPath:
                                                              '#/properties/sharedClones/type',
                                                            keyword: 'type',
                                                            params: {
                                                              type: 'string',
                                                            },
                                                            message:
                                                              'must be string',
                                                          },
                                                        ];
                                                        return false;
                                                      }
                                                      var valid0 =
                                                        _errs71 === errors;
                                                    } else {
                                                      var valid0 = true;
                                                    }
                                                    if (valid0) {
                                                      if (
                                                        data.state !== undefined
                                                      ) {
                                                        const _errs73 = errors;
                                                        if (
                                                          typeof data.state !==
                                                          'string'
                                                        ) {
                                                          validate21.errors = [
                                                            {
                                                              instancePath:
                                                                instancePath +
                                                                '/state',
                                                              schemaPath:
                                                                '#/properties/state/type',
                                                              keyword: 'type',
                                                              params: {
                                                                type: 'string',
                                                              },
                                                              message:
                                                                'must be string',
                                                            },
                                                          ];
                                                          return false;
                                                        }
                                                        var valid0 =
                                                          _errs73 === errors;
                                                      } else {
                                                        var valid0 = true;
                                                      }
                                                      if (valid0) {
                                                        if (
                                                          data.unknownIdentity !==
                                                          undefined
                                                        ) {
                                                          const _errs75 =
                                                            errors;
                                                          if (
                                                            typeof data.unknownIdentity !==
                                                            'string'
                                                          ) {
                                                            validate21.errors =
                                                              [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/unknownIdentity',
                                                                  schemaPath:
                                                                    '#/properties/unknownIdentity/type',
                                                                  keyword:
                                                                    'type',
                                                                  params: {
                                                                    type: 'string',
                                                                  },
                                                                  message:
                                                                    'must be string',
                                                                },
                                                              ];
                                                            return false;
                                                          }
                                                          var valid0 =
                                                            _errs75 === errors;
                                                        } else {
                                                          var valid0 = true;
                                                        }
                                                        if (valid0) {
                                                          if (
                                                            data.volumeIdentity !==
                                                            undefined
                                                          ) {
                                                            let data36 =
                                                              data.volumeIdentity;
                                                            const _errs77 =
                                                              errors;
                                                            if (
                                                              typeof data36 !==
                                                                'string' &&
                                                              data36 !== null
                                                            ) {
                                                              validate21.errors =
                                                                [
                                                                  {
                                                                    instancePath:
                                                                      instancePath +
                                                                      '/volumeIdentity',
                                                                    schemaPath:
                                                                      '#/properties/volumeIdentity/type',
                                                                    keyword:
                                                                      'type',
                                                                    params: {
                                                                      type: schema27
                                                                        .properties
                                                                        .volumeIdentity
                                                                        .type,
                                                                    },
                                                                    message:
                                                                      'must be string,null',
                                                                  },
                                                                ];
                                                              return false;
                                                            }
                                                            var valid0 =
                                                              _errs77 ===
                                                              errors;
                                                          } else {
                                                            var valid0 = true;
                                                          }
                                                        }
                                                      }
                                                    }
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate21.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate21.errors = vErrors;
  return errors === 0;
}
export const validateUsageFiles = validate25;
const schema32 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageFilesPage',
  type: 'object',
  properties: {
    items: { type: 'array', items: { $ref: '#/definitions/UsageFileView' } },
    jobId: { type: 'string' },
    offset: { type: 'integer', format: 'uint', minimum: 0 },
    partial: { type: 'boolean' },
    total: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: ['jobId', 'items', 'offset', 'total', 'partial'],
  definitions: {
    Availability: {
      type: 'string',
      enum: ['Local', 'CloudOnly', 'Pinned', 'SyncError', 'Syncing', 'Unknown'],
    },
    BrowseEntry: {
      type: 'object',
      properties: {
        availability: {
          anyOf: [{ $ref: '#/definitions/Availability' }, { type: 'null' }],
        },
        bytes: { type: ['string', 'null'] },
        cloudReview: {
          anyOf: [{ $ref: '#/definitions/CloudReview' }, { type: 'null' }],
        },
        created: { type: ['integer', 'null'], format: 'int64' },
        error: { type: ['string', 'null'] },
        id: { type: 'string' },
        kind: { type: 'string' },
        modified: { type: ['integer', 'null'], format: 'int64' },
        name: { type: 'string' },
        path: { $ref: '#/definitions/BrowsePath' },
        permissions: { type: ['string', 'null'], default: null },
        readOnly: { type: ['boolean', 'null'] },
      },
      additionalProperties: false,
      required: ['id', 'name', 'path', 'kind'],
    },
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    CloudReview: { type: 'string', enum: ['Finder', 'Explorer'] },
    UsageFileView: {
      type: 'object',
      properties: {
        accessed: { type: ['integer', 'null'], format: 'int64' },
        allocated: { type: ['string', 'null'] },
        category: { type: 'string' },
        entry: { $ref: '#/definitions/BrowseEntry' },
        estimatedReclaimable: { type: ['string', 'null'] },
        parentPath: { $ref: '#/definitions/BrowsePath' },
        usage: { type: 'string' },
      },
      additionalProperties: false,
      required: ['entry', 'parentPath', 'usage', 'category'],
    },
  },
};
const schema33 = {
  type: 'object',
  properties: {
    accessed: { type: ['integer', 'null'], format: 'int64' },
    allocated: { type: ['string', 'null'] },
    category: { type: 'string' },
    entry: { $ref: '#/definitions/BrowseEntry' },
    estimatedReclaimable: { type: ['string', 'null'] },
    parentPath: { $ref: '#/definitions/BrowsePath' },
    usage: { type: 'string' },
  },
  additionalProperties: false,
  required: ['entry', 'parentPath', 'usage', 'category'],
};
const schema37 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
const schema34 = {
  type: 'object',
  properties: {
    availability: {
      anyOf: [{ $ref: '#/definitions/Availability' }, { type: 'null' }],
    },
    bytes: { type: ['string', 'null'] },
    cloudReview: {
      anyOf: [{ $ref: '#/definitions/CloudReview' }, { type: 'null' }],
    },
    created: { type: ['integer', 'null'], format: 'int64' },
    error: { type: ['string', 'null'] },
    id: { type: 'string' },
    kind: { type: 'string' },
    modified: { type: ['integer', 'null'], format: 'int64' },
    name: { type: 'string' },
    path: { $ref: '#/definitions/BrowsePath' },
    permissions: { type: ['string', 'null'], default: null },
    readOnly: { type: ['boolean', 'null'] },
  },
  additionalProperties: false,
  required: ['id', 'name', 'path', 'kind'],
};
const schema35 = {
  type: 'string',
  enum: ['Local', 'CloudOnly', 'Pinned', 'SyncError', 'Syncing', 'Unknown'],
};
const schema36 = { type: 'string', enum: ['Finder', 'Explorer'] };
function validate27(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.kind === undefined && (missing0 = 'kind'))
      ) {
        validate27.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema34.properties, key0)) {
            validate27.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.availability !== undefined) {
            let data0 = data.availability;
            const _errs2 = errors;
            const _errs3 = errors;
            let valid1 = false;
            const _errs4 = errors;
            if (typeof data0 !== 'string') {
              const err0 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/definitions/Availability/type',
                keyword: 'type',
                params: { type: 'string' },
                message: 'must be string',
              };
              if (vErrors === null) {
                vErrors = [err0];
              } else {
                vErrors.push(err0);
              }
              errors++;
            }
            if (!(
              data0 === 'Local' ||
              data0 === 'CloudOnly' ||
              data0 === 'Pinned' ||
              data0 === 'SyncError' ||
              data0 === 'Syncing' ||
              data0 === 'Unknown'
            )) {
              const err1 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/definitions/Availability/enum',
                keyword: 'enum',
                params: { allowedValues: schema35.enum },
                message: 'must be equal to one of the allowed values',
              };
              if (vErrors === null) {
                vErrors = [err1];
              } else {
                vErrors.push(err1);
              }
              errors++;
            }
            var _valid0 = _errs4 === errors;
            valid1 = valid1 || _valid0;
            if (!valid1) {
              const _errs7 = errors;
              if (data0 !== null) {
                const err2 = {
                  instancePath: instancePath + '/availability',
                  schemaPath: '#/properties/availability/anyOf/1/type',
                  keyword: 'type',
                  params: { type: 'null' },
                  message: 'must be null',
                };
                if (vErrors === null) {
                  vErrors = [err2];
                } else {
                  vErrors.push(err2);
                }
                errors++;
              }
              var _valid0 = _errs7 === errors;
              valid1 = valid1 || _valid0;
            }
            if (!valid1) {
              const err3 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/properties/availability/anyOf',
                keyword: 'anyOf',
                params: {},
                message: 'must match a schema in anyOf',
              };
              if (vErrors === null) {
                vErrors = [err3];
              } else {
                vErrors.push(err3);
              }
              errors++;
              validate27.errors = vErrors;
              return false;
            } else {
              errors = _errs3;
              if (vErrors !== null) {
                if (_errs3) {
                  vErrors.length = _errs3;
                } else {
                  vErrors = null;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bytes !== undefined) {
              let data1 = data.bytes;
              const _errs9 = errors;
              if (typeof data1 !== 'string' && data1 !== null) {
                validate27.errors = [
                  {
                    instancePath: instancePath + '/bytes',
                    schemaPath: '#/properties/bytes/type',
                    keyword: 'type',
                    params: { type: schema34.properties.bytes.type },
                    message: 'must be string,null',
                  },
                ];
                return false;
              }
              var valid0 = _errs9 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.cloudReview !== undefined) {
                let data2 = data.cloudReview;
                const _errs11 = errors;
                const _errs12 = errors;
                let valid3 = false;
                const _errs13 = errors;
                if (typeof data2 !== 'string') {
                  const err4 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/definitions/CloudReview/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  };
                  if (vErrors === null) {
                    vErrors = [err4];
                  } else {
                    vErrors.push(err4);
                  }
                  errors++;
                }
                if (!(data2 === 'Finder' || data2 === 'Explorer')) {
                  const err5 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/definitions/CloudReview/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema36.enum },
                    message: 'must be equal to one of the allowed values',
                  };
                  if (vErrors === null) {
                    vErrors = [err5];
                  } else {
                    vErrors.push(err5);
                  }
                  errors++;
                }
                var _valid1 = _errs13 === errors;
                valid3 = valid3 || _valid1;
                if (!valid3) {
                  const _errs16 = errors;
                  if (data2 !== null) {
                    const err6 = {
                      instancePath: instancePath + '/cloudReview',
                      schemaPath: '#/properties/cloudReview/anyOf/1/type',
                      keyword: 'type',
                      params: { type: 'null' },
                      message: 'must be null',
                    };
                    if (vErrors === null) {
                      vErrors = [err6];
                    } else {
                      vErrors.push(err6);
                    }
                    errors++;
                  }
                  var _valid1 = _errs16 === errors;
                  valid3 = valid3 || _valid1;
                }
                if (!valid3) {
                  const err7 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/properties/cloudReview/anyOf',
                    keyword: 'anyOf',
                    params: {},
                    message: 'must match a schema in anyOf',
                  };
                  if (vErrors === null) {
                    vErrors = [err7];
                  } else {
                    vErrors.push(err7);
                  }
                  errors++;
                  validate27.errors = vErrors;
                  return false;
                } else {
                  errors = _errs12;
                  if (vErrors !== null) {
                    if (_errs12) {
                      vErrors.length = _errs12;
                    } else {
                      vErrors = null;
                    }
                  }
                }
                var valid0 = _errs11 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.created !== undefined) {
                  let data3 = data.created;
                  const _errs18 = errors;
                  if (
                    !(
                      typeof data3 == 'number' &&
                      !(data3 % 1) &&
                      !isNaN(data3)
                    ) &&
                    data3 !== null
                  ) {
                    validate27.errors = [
                      {
                        instancePath: instancePath + '/created',
                        schemaPath: '#/properties/created/type',
                        keyword: 'type',
                        params: { type: schema34.properties.created.type },
                        message: 'must be integer,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.error !== undefined) {
                    let data4 = data.error;
                    const _errs20 = errors;
                    if (typeof data4 !== 'string' && data4 !== null) {
                      validate27.errors = [
                        {
                          instancePath: instancePath + '/error',
                          schemaPath: '#/properties/error/type',
                          keyword: 'type',
                          params: { type: schema34.properties.error.type },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs20 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.id !== undefined) {
                      const _errs22 = errors;
                      if (typeof data.id !== 'string') {
                        validate27.errors = [
                          {
                            instancePath: instancePath + '/id',
                            schemaPath: '#/properties/id/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs22 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.kind !== undefined) {
                        const _errs24 = errors;
                        if (typeof data.kind !== 'string') {
                          validate27.errors = [
                            {
                              instancePath: instancePath + '/kind',
                              schemaPath: '#/properties/kind/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs24 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.modified !== undefined) {
                          let data7 = data.modified;
                          const _errs26 = errors;
                          if (
                            !(
                              typeof data7 == 'number' &&
                              !(data7 % 1) &&
                              !isNaN(data7)
                            ) &&
                            data7 !== null
                          ) {
                            validate27.errors = [
                              {
                                instancePath: instancePath + '/modified',
                                schemaPath: '#/properties/modified/type',
                                keyword: 'type',
                                params: {
                                  type: schema34.properties.modified.type,
                                },
                                message: 'must be integer,null',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs26 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.name !== undefined) {
                            const _errs28 = errors;
                            if (typeof data.name !== 'string') {
                              validate27.errors = [
                                {
                                  instancePath: instancePath + '/name',
                                  schemaPath: '#/properties/name/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs28 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.path !== undefined) {
                              let data9 = data.path;
                              const _errs30 = errors;
                              const _errs32 = errors;
                              let valid6 = false;
                              let passing0 = null;
                              const _errs33 = errors;
                              if (errors === _errs33) {
                                if (
                                  data9 &&
                                  typeof data9 == 'object' &&
                                  !Array.isArray(data9)
                                ) {
                                  let missing1;
                                  if (
                                    data9.Unix === undefined &&
                                    (missing1 = 'Unix')
                                  ) {
                                    const err8 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/required',
                                      keyword: 'required',
                                      params: { missingProperty: missing1 },
                                      message:
                                        "must have required property '" +
                                        missing1 +
                                        "'",
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err8];
                                    } else {
                                      vErrors.push(err8);
                                    }
                                    errors++;
                                  } else {
                                    const _errs35 = errors;
                                    for (const key1 in data9) {
                                      if (!(key1 === 'Unix')) {
                                        const err9 = {
                                          instancePath: instancePath + '/path',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                          keyword: 'additionalProperties',
                                          params: { additionalProperty: key1 },
                                          message:
                                            'must NOT have additional properties',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err9];
                                        } else {
                                          vErrors.push(err9);
                                        }
                                        errors++;
                                        break;
                                      }
                                    }
                                    if (_errs35 === errors) {
                                      if (data9.Unix !== undefined) {
                                        let data10 = data9.Unix;
                                        const _errs36 = errors;
                                        if (errors === _errs36) {
                                          if (Array.isArray(data10)) {
                                            var valid8 = true;
                                            const len0 = data10.length;
                                            for (let i0 = 0; i0 < len0; i0++) {
                                              let data11 = data10[i0];
                                              const _errs38 = errors;
                                              if (!(
                                                typeof data11 == 'number' &&
                                                !(data11 % 1) &&
                                                !isNaN(data11)
                                              )) {
                                                const err10 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Unix/' +
                                                    i0,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                                  keyword: 'type',
                                                  params: { type: 'integer' },
                                                  message: 'must be integer',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err10];
                                                } else {
                                                  vErrors.push(err10);
                                                }
                                                errors++;
                                              }
                                              if (errors === _errs38) {
                                                if (typeof data11 == 'number') {
                                                  if (
                                                    data11 > 255 ||
                                                    isNaN(data11)
                                                  ) {
                                                    const err11 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Unix/' +
                                                        i0,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                      keyword: 'maximum',
                                                      params: {
                                                        comparison: '<=',
                                                        limit: 255,
                                                      },
                                                      message: 'must be <= 255',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err11];
                                                    } else {
                                                      vErrors.push(err11);
                                                    }
                                                    errors++;
                                                  } else {
                                                    if (
                                                      data11 < 0 ||
                                                      isNaN(data11)
                                                    ) {
                                                      const err12 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/path/Unix/' +
                                                          i0,
                                                        schemaPath:
                                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                        keyword: 'minimum',
                                                        params: {
                                                          comparison: '>=',
                                                          limit: 0,
                                                        },
                                                        message: 'must be >= 0',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err12];
                                                      } else {
                                                        vErrors.push(err12);
                                                      }
                                                      errors++;
                                                    }
                                                  }
                                                }
                                              }
                                              var valid8 = _errs38 === errors;
                                              if (!valid8) {
                                                break;
                                              }
                                            }
                                          } else {
                                            const err13 = {
                                              instancePath:
                                                instancePath + '/path/Unix',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err13];
                                            } else {
                                              vErrors.push(err13);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                  }
                                } else {
                                  const err14 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/type',
                                    keyword: 'type',
                                    params: { type: 'object' },
                                    message: 'must be object',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err14];
                                  } else {
                                    vErrors.push(err14);
                                  }
                                  errors++;
                                }
                              }
                              var _valid2 = _errs33 === errors;
                              if (_valid2) {
                                valid6 = true;
                                passing0 = 0;
                              }
                              const _errs40 = errors;
                              if (errors === _errs40) {
                                if (
                                  data9 &&
                                  typeof data9 == 'object' &&
                                  !Array.isArray(data9)
                                ) {
                                  let missing2;
                                  if (
                                    data9.Windows === undefined &&
                                    (missing2 = 'Windows')
                                  ) {
                                    const err15 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/required',
                                      keyword: 'required',
                                      params: { missingProperty: missing2 },
                                      message:
                                        "must have required property '" +
                                        missing2 +
                                        "'",
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err15];
                                    } else {
                                      vErrors.push(err15);
                                    }
                                    errors++;
                                  } else {
                                    const _errs42 = errors;
                                    for (const key2 in data9) {
                                      if (!(key2 === 'Windows')) {
                                        const err16 = {
                                          instancePath: instancePath + '/path',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                          keyword: 'additionalProperties',
                                          params: { additionalProperty: key2 },
                                          message:
                                            'must NOT have additional properties',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err16];
                                        } else {
                                          vErrors.push(err16);
                                        }
                                        errors++;
                                        break;
                                      }
                                    }
                                    if (_errs42 === errors) {
                                      if (data9.Windows !== undefined) {
                                        let data12 = data9.Windows;
                                        const _errs43 = errors;
                                        if (errors === _errs43) {
                                          if (Array.isArray(data12)) {
                                            var valid10 = true;
                                            const len1 = data12.length;
                                            for (let i1 = 0; i1 < len1; i1++) {
                                              let data13 = data12[i1];
                                              const _errs45 = errors;
                                              if (!(
                                                typeof data13 == 'number' &&
                                                !(data13 % 1) &&
                                                !isNaN(data13)
                                              )) {
                                                const err17 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Windows/' +
                                                    i1,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                                  keyword: 'type',
                                                  params: { type: 'integer' },
                                                  message: 'must be integer',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err17];
                                                } else {
                                                  vErrors.push(err17);
                                                }
                                                errors++;
                                              }
                                              if (errors === _errs45) {
                                                if (typeof data13 == 'number') {
                                                  if (
                                                    data13 > 65535 ||
                                                    isNaN(data13)
                                                  ) {
                                                    const err18 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Windows/' +
                                                        i1,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                      keyword: 'maximum',
                                                      params: {
                                                        comparison: '<=',
                                                        limit: 65535,
                                                      },
                                                      message:
                                                        'must be <= 65535',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err18];
                                                    } else {
                                                      vErrors.push(err18);
                                                    }
                                                    errors++;
                                                  } else {
                                                    if (
                                                      data13 < 0 ||
                                                      isNaN(data13)
                                                    ) {
                                                      const err19 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/path/Windows/' +
                                                          i1,
                                                        schemaPath:
                                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                        keyword: 'minimum',
                                                        params: {
                                                          comparison: '>=',
                                                          limit: 0,
                                                        },
                                                        message: 'must be >= 0',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err19];
                                                      } else {
                                                        vErrors.push(err19);
                                                      }
                                                      errors++;
                                                    }
                                                  }
                                                }
                                              }
                                              var valid10 = _errs45 === errors;
                                              if (!valid10) {
                                                break;
                                              }
                                            }
                                          } else {
                                            const err20 = {
                                              instancePath:
                                                instancePath + '/path/Windows',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err20];
                                            } else {
                                              vErrors.push(err20);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                  }
                                } else {
                                  const err21 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/type',
                                    keyword: 'type',
                                    params: { type: 'object' },
                                    message: 'must be object',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err21];
                                  } else {
                                    vErrors.push(err21);
                                  }
                                  errors++;
                                }
                              }
                              var _valid2 = _errs40 === errors;
                              if (_valid2 && valid6) {
                                valid6 = false;
                                passing0 = [passing0, 1];
                              } else {
                                if (_valid2) {
                                  valid6 = true;
                                  passing0 = 1;
                                }
                              }
                              if (!valid6) {
                                const err22 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath: '#/definitions/BrowsePath/oneOf',
                                  keyword: 'oneOf',
                                  params: { passingSchemas: passing0 },
                                  message:
                                    'must match exactly one schema in oneOf',
                                };
                                if (vErrors === null) {
                                  vErrors = [err22];
                                } else {
                                  vErrors.push(err22);
                                }
                                errors++;
                                validate27.errors = vErrors;
                                return false;
                              } else {
                                errors = _errs32;
                                if (vErrors !== null) {
                                  if (_errs32) {
                                    vErrors.length = _errs32;
                                  } else {
                                    vErrors = null;
                                  }
                                }
                              }
                              var valid0 = _errs30 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.permissions !== undefined) {
                                let data14 = data.permissions;
                                const _errs47 = errors;
                                if (
                                  typeof data14 !== 'string' &&
                                  data14 !== null
                                ) {
                                  validate27.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/permissions',
                                      schemaPath:
                                        '#/properties/permissions/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema34.properties.permissions
                                          .type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs47 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.readOnly !== undefined) {
                                  let data15 = data.readOnly;
                                  const _errs49 = errors;
                                  if (
                                    typeof data15 !== 'boolean' &&
                                    data15 !== null
                                  ) {
                                    validate27.errors = [
                                      {
                                        instancePath:
                                          instancePath + '/readOnly',
                                        schemaPath:
                                          '#/properties/readOnly/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema34.properties.readOnly
                                            .type,
                                        },
                                        message: 'must be boolean,null',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs49 === errors;
                                } else {
                                  var valid0 = true;
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate27.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate27.errors = vErrors;
  return errors === 0;
}
function validate26(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.entry === undefined && (missing0 = 'entry')) ||
        (data.parentPath === undefined && (missing0 = 'parentPath')) ||
        (data.usage === undefined && (missing0 = 'usage')) ||
        (data.category === undefined && (missing0 = 'category'))
      ) {
        validate26.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'accessed' ||
            key0 === 'allocated' ||
            key0 === 'category' ||
            key0 === 'entry' ||
            key0 === 'estimatedReclaimable' ||
            key0 === 'parentPath' ||
            key0 === 'usage'
          )) {
            validate26.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.accessed !== undefined) {
            let data0 = data.accessed;
            const _errs2 = errors;
            if (
              !(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0)) &&
              data0 !== null
            ) {
              validate26.errors = [
                {
                  instancePath: instancePath + '/accessed',
                  schemaPath: '#/properties/accessed/type',
                  keyword: 'type',
                  params: { type: schema33.properties.accessed.type },
                  message: 'must be integer,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.allocated !== undefined) {
              let data1 = data.allocated;
              const _errs4 = errors;
              if (typeof data1 !== 'string' && data1 !== null) {
                validate26.errors = [
                  {
                    instancePath: instancePath + '/allocated',
                    schemaPath: '#/properties/allocated/type',
                    keyword: 'type',
                    params: { type: schema33.properties.allocated.type },
                    message: 'must be string,null',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.category !== undefined) {
                const _errs6 = errors;
                if (typeof data.category !== 'string') {
                  validate26.errors = [
                    {
                      instancePath: instancePath + '/category',
                      schemaPath: '#/properties/category/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.entry !== undefined) {
                  const _errs8 = errors;
                  if (
                    !validate27(data.entry, {
                      instancePath: instancePath + '/entry',
                      parentData: data,
                      parentDataProperty: 'entry',
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate27.errors
                        : vErrors.concat(validate27.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.estimatedReclaimable !== undefined) {
                    let data4 = data.estimatedReclaimable;
                    const _errs9 = errors;
                    if (typeof data4 !== 'string' && data4 !== null) {
                      validate26.errors = [
                        {
                          instancePath: instancePath + '/estimatedReclaimable',
                          schemaPath: '#/properties/estimatedReclaimable/type',
                          keyword: 'type',
                          params: {
                            type: schema33.properties.estimatedReclaimable.type,
                          },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.parentPath !== undefined) {
                      let data5 = data.parentPath;
                      const _errs11 = errors;
                      const _errs13 = errors;
                      let valid2 = false;
                      let passing0 = null;
                      const _errs14 = errors;
                      if (errors === _errs14) {
                        if (
                          data5 &&
                          typeof data5 == 'object' &&
                          !Array.isArray(data5)
                        ) {
                          let missing1;
                          if (data5.Unix === undefined && (missing1 = 'Unix')) {
                            const err0 = {
                              instancePath: instancePath + '/parentPath',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/required',
                              keyword: 'required',
                              params: { missingProperty: missing1 },
                              message:
                                "must have required property '" +
                                missing1 +
                                "'",
                            };
                            if (vErrors === null) {
                              vErrors = [err0];
                            } else {
                              vErrors.push(err0);
                            }
                            errors++;
                          } else {
                            const _errs16 = errors;
                            for (const key1 in data5) {
                              if (!(key1 === 'Unix')) {
                                const err1 = {
                                  instancePath: instancePath + '/parentPath',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key1 },
                                  message:
                                    'must NOT have additional properties',
                                };
                                if (vErrors === null) {
                                  vErrors = [err1];
                                } else {
                                  vErrors.push(err1);
                                }
                                errors++;
                                break;
                              }
                            }
                            if (_errs16 === errors) {
                              if (data5.Unix !== undefined) {
                                let data6 = data5.Unix;
                                const _errs17 = errors;
                                if (errors === _errs17) {
                                  if (Array.isArray(data6)) {
                                    var valid4 = true;
                                    const len0 = data6.length;
                                    for (let i0 = 0; i0 < len0; i0++) {
                                      let data7 = data6[i0];
                                      const _errs19 = errors;
                                      if (!(
                                        typeof data7 == 'number' &&
                                        !(data7 % 1) &&
                                        !isNaN(data7)
                                      )) {
                                        const err2 = {
                                          instancePath:
                                            instancePath +
                                            '/parentPath/Unix/' +
                                            i0,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err2];
                                        } else {
                                          vErrors.push(err2);
                                        }
                                        errors++;
                                      }
                                      if (errors === _errs19) {
                                        if (typeof data7 == 'number') {
                                          if (data7 > 255 || isNaN(data7)) {
                                            const err3 = {
                                              instancePath:
                                                instancePath +
                                                '/parentPath/Unix/' +
                                                i0,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                              keyword: 'maximum',
                                              params: {
                                                comparison: '<=',
                                                limit: 255,
                                              },
                                              message: 'must be <= 255',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err3];
                                            } else {
                                              vErrors.push(err3);
                                            }
                                            errors++;
                                          } else {
                                            if (data7 < 0 || isNaN(data7)) {
                                              const err4 = {
                                                instancePath:
                                                  instancePath +
                                                  '/parentPath/Unix/' +
                                                  i0,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                keyword: 'minimum',
                                                params: {
                                                  comparison: '>=',
                                                  limit: 0,
                                                },
                                                message: 'must be >= 0',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err4];
                                              } else {
                                                vErrors.push(err4);
                                              }
                                              errors++;
                                            }
                                          }
                                        }
                                      }
                                      var valid4 = _errs19 === errors;
                                      if (!valid4) {
                                        break;
                                      }
                                    }
                                  } else {
                                    const err5 = {
                                      instancePath:
                                        instancePath + '/parentPath/Unix',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err5];
                                    } else {
                                      vErrors.push(err5);
                                    }
                                    errors++;
                                  }
                                }
                              }
                            }
                          }
                        } else {
                          const err6 = {
                            instancePath: instancePath + '/parentPath',
                            schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          };
                          if (vErrors === null) {
                            vErrors = [err6];
                          } else {
                            vErrors.push(err6);
                          }
                          errors++;
                        }
                      }
                      var _valid0 = _errs14 === errors;
                      if (_valid0) {
                        valid2 = true;
                        passing0 = 0;
                      }
                      const _errs21 = errors;
                      if (errors === _errs21) {
                        if (
                          data5 &&
                          typeof data5 == 'object' &&
                          !Array.isArray(data5)
                        ) {
                          let missing2;
                          if (
                            data5.Windows === undefined &&
                            (missing2 = 'Windows')
                          ) {
                            const err7 = {
                              instancePath: instancePath + '/parentPath',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/required',
                              keyword: 'required',
                              params: { missingProperty: missing2 },
                              message:
                                "must have required property '" +
                                missing2 +
                                "'",
                            };
                            if (vErrors === null) {
                              vErrors = [err7];
                            } else {
                              vErrors.push(err7);
                            }
                            errors++;
                          } else {
                            const _errs23 = errors;
                            for (const key2 in data5) {
                              if (!(key2 === 'Windows')) {
                                const err8 = {
                                  instancePath: instancePath + '/parentPath',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key2 },
                                  message:
                                    'must NOT have additional properties',
                                };
                                if (vErrors === null) {
                                  vErrors = [err8];
                                } else {
                                  vErrors.push(err8);
                                }
                                errors++;
                                break;
                              }
                            }
                            if (_errs23 === errors) {
                              if (data5.Windows !== undefined) {
                                let data8 = data5.Windows;
                                const _errs24 = errors;
                                if (errors === _errs24) {
                                  if (Array.isArray(data8)) {
                                    var valid6 = true;
                                    const len1 = data8.length;
                                    for (let i1 = 0; i1 < len1; i1++) {
                                      let data9 = data8[i1];
                                      const _errs26 = errors;
                                      if (!(
                                        typeof data9 == 'number' &&
                                        !(data9 % 1) &&
                                        !isNaN(data9)
                                      )) {
                                        const err9 = {
                                          instancePath:
                                            instancePath +
                                            '/parentPath/Windows/' +
                                            i1,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err9];
                                        } else {
                                          vErrors.push(err9);
                                        }
                                        errors++;
                                      }
                                      if (errors === _errs26) {
                                        if (typeof data9 == 'number') {
                                          if (data9 > 65535 || isNaN(data9)) {
                                            const err10 = {
                                              instancePath:
                                                instancePath +
                                                '/parentPath/Windows/' +
                                                i1,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                              keyword: 'maximum',
                                              params: {
                                                comparison: '<=',
                                                limit: 65535,
                                              },
                                              message: 'must be <= 65535',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err10];
                                            } else {
                                              vErrors.push(err10);
                                            }
                                            errors++;
                                          } else {
                                            if (data9 < 0 || isNaN(data9)) {
                                              const err11 = {
                                                instancePath:
                                                  instancePath +
                                                  '/parentPath/Windows/' +
                                                  i1,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                keyword: 'minimum',
                                                params: {
                                                  comparison: '>=',
                                                  limit: 0,
                                                },
                                                message: 'must be >= 0',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err11];
                                              } else {
                                                vErrors.push(err11);
                                              }
                                              errors++;
                                            }
                                          }
                                        }
                                      }
                                      var valid6 = _errs26 === errors;
                                      if (!valid6) {
                                        break;
                                      }
                                    }
                                  } else {
                                    const err12 = {
                                      instancePath:
                                        instancePath + '/parentPath/Windows',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err12];
                                    } else {
                                      vErrors.push(err12);
                                    }
                                    errors++;
                                  }
                                }
                              }
                            }
                          }
                        } else {
                          const err13 = {
                            instancePath: instancePath + '/parentPath',
                            schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          };
                          if (vErrors === null) {
                            vErrors = [err13];
                          } else {
                            vErrors.push(err13);
                          }
                          errors++;
                        }
                      }
                      var _valid0 = _errs21 === errors;
                      if (_valid0 && valid2) {
                        valid2 = false;
                        passing0 = [passing0, 1];
                      } else {
                        if (_valid0) {
                          valid2 = true;
                          passing0 = 1;
                        }
                      }
                      if (!valid2) {
                        const err14 = {
                          instancePath: instancePath + '/parentPath',
                          schemaPath: '#/definitions/BrowsePath/oneOf',
                          keyword: 'oneOf',
                          params: { passingSchemas: passing0 },
                          message: 'must match exactly one schema in oneOf',
                        };
                        if (vErrors === null) {
                          vErrors = [err14];
                        } else {
                          vErrors.push(err14);
                        }
                        errors++;
                        validate26.errors = vErrors;
                        return false;
                      } else {
                        errors = _errs13;
                        if (vErrors !== null) {
                          if (_errs13) {
                            vErrors.length = _errs13;
                          } else {
                            vErrors = null;
                          }
                        }
                      }
                      var valid0 = _errs11 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.usage !== undefined) {
                        const _errs28 = errors;
                        if (typeof data.usage !== 'string') {
                          validate26.errors = [
                            {
                              instancePath: instancePath + '/usage',
                              schemaPath: '#/properties/usage/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs28 === errors;
                      } else {
                        var valid0 = true;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate26.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate26.errors = vErrors;
  return errors === 0;
}
function validate25(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.jobId === undefined && (missing0 = 'jobId')) ||
        (data.items === undefined && (missing0 = 'items')) ||
        (data.offset === undefined && (missing0 = 'offset')) ||
        (data.total === undefined && (missing0 = 'total')) ||
        (data.partial === undefined && (missing0 = 'partial'))
      ) {
        validate25.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'items' ||
            key0 === 'jobId' ||
            key0 === 'offset' ||
            key0 === 'partial' ||
            key0 === 'total'
          )) {
            validate25.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.items !== undefined) {
            let data0 = data.items;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate26(data0[i0], {
                      instancePath: instancePath + '/items/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate26.errors
                        : vErrors.concat(validate26.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate25.errors = [
                  {
                    instancePath: instancePath + '/items',
                    schemaPath: '#/properties/items/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.jobId !== undefined) {
              const _errs5 = errors;
              if (typeof data.jobId !== 'string') {
                validate25.errors = [
                  {
                    instancePath: instancePath + '/jobId',
                    schemaPath: '#/properties/jobId/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.offset !== undefined) {
                let data3 = data.offset;
                const _errs7 = errors;
                if (!(
                  typeof data3 == 'number' &&
                  !(data3 % 1) &&
                  !isNaN(data3)
                )) {
                  validate25.errors = [
                    {
                      instancePath: instancePath + '/offset',
                      schemaPath: '#/properties/offset/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs7) {
                  if (typeof data3 == 'number') {
                    if (data3 < 0 || isNaN(data3)) {
                      validate25.errors = [
                        {
                          instancePath: instancePath + '/offset',
                          schemaPath: '#/properties/offset/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.partial !== undefined) {
                  const _errs9 = errors;
                  if (typeof data.partial !== 'boolean') {
                    validate25.errors = [
                      {
                        instancePath: instancePath + '/partial',
                        schemaPath: '#/properties/partial/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.total !== undefined) {
                    let data5 = data.total;
                    const _errs11 = errors;
                    if (!(
                      typeof data5 == 'number' &&
                      !(data5 % 1) &&
                      !isNaN(data5)
                    )) {
                      validate25.errors = [
                        {
                          instancePath: instancePath + '/total',
                          schemaPath: '#/properties/total/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs11) {
                      if (typeof data5 == 'number') {
                        if (data5 < 0 || isNaN(data5)) {
                          validate25.errors = [
                            {
                              instancePath: instancePath + '/total',
                              schemaPath: '#/properties/total/minimum',
                              keyword: 'minimum',
                              params: { comparison: '>=', limit: 0 },
                              message: 'must be >= 0',
                            },
                          ];
                          return false;
                        }
                      }
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate25.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate25.errors = vErrors;
  return errors === 0;
}
export const validateUsageHistory = validate30;
const schema39 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageHistory',
  type: 'object',
  properties: {
    growth: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageGrowth' },
    },
    scans: {
      type: 'array',
      items: { $ref: '#/definitions/UsageHistoryEntry' },
    },
  },
  additionalProperties: false,
  required: ['scans'],
  definitions: {
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    UsageCategoryView: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        files: { type: 'string' },
        name: { type: 'string' },
      },
      additionalProperties: false,
      required: ['name', 'bytes', 'files'],
    },
    UsageForecast: {
      type: 'object',
      properties: {
        bytesPerDay: { type: 'string' },
        days: { type: 'integer', format: 'uint64', minimum: 0 },
        samples: { type: 'integer', format: 'uint', minimum: 0 },
      },
      additionalProperties: false,
      required: ['days', 'bytesPerDay', 'samples'],
    },
    UsageGrowth: {
      type: 'object',
      properties: {
        dailyIds: { type: 'array', items: { type: 'string' } },
        forecast: {
          anyOf: [{ $ref: '#/definitions/UsageForecast' }, { type: 'null' }],
        },
      },
      additionalProperties: false,
      required: ['dailyIds'],
    },
    UsageHistoryEntry: {
      type: 'object',
      properties: {
        allocated: { type: ['string', 'null'] },
        bytes: { type: 'string' },
        categories: {
          type: 'array',
          default: [],
          items: { $ref: '#/definitions/UsageCategoryView' },
        },
        directories: { type: ['string', 'null'] },
        excluded: { type: 'string' },
        files: { type: 'string' },
        finishedAt: { type: ['integer', 'null'], format: 'int64' },
        id: { type: 'string' },
        label: { type: 'string' },
        partial: { type: 'boolean' },
        policy: { type: ['string', 'null'] },
        root: { $ref: '#/definitions/BrowsePath' },
        rootIdentity: { type: ['string', 'null'] },
        startedAt: { type: 'integer', format: 'int64' },
        state: { type: 'string' },
        volumeAvailable: { type: ['string', 'null'] },
        volumeTotal: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: [
        'id',
        'root',
        'label',
        'startedAt',
        'bytes',
        'files',
        'excluded',
        'partial',
        'state',
      ],
    },
  },
};
const schema40 = {
  type: 'object',
  properties: {
    dailyIds: { type: 'array', items: { type: 'string' } },
    forecast: {
      anyOf: [{ $ref: '#/definitions/UsageForecast' }, { type: 'null' }],
    },
  },
  additionalProperties: false,
  required: ['dailyIds'],
};
const schema41 = {
  type: 'object',
  properties: {
    bytesPerDay: { type: 'string' },
    days: { type: 'integer', format: 'uint64', minimum: 0 },
    samples: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: ['days', 'bytesPerDay', 'samples'],
};
function validate31(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (data.dailyIds === undefined && (missing0 = 'dailyIds')) {
        validate31.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'dailyIds' || key0 === 'forecast')) {
            validate31.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.dailyIds !== undefined) {
            let data0 = data.dailyIds;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (typeof data0[i0] !== 'string') {
                    validate31.errors = [
                      {
                        instancePath: instancePath + '/dailyIds/' + i0,
                        schemaPath: '#/properties/dailyIds/items/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate31.errors = [
                  {
                    instancePath: instancePath + '/dailyIds',
                    schemaPath: '#/properties/dailyIds/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.forecast !== undefined) {
              let data2 = data.forecast;
              const _errs6 = errors;
              const _errs7 = errors;
              let valid2 = false;
              const _errs8 = errors;
              const _errs9 = errors;
              if (errors === _errs9) {
                if (
                  data2 &&
                  typeof data2 == 'object' &&
                  !Array.isArray(data2)
                ) {
                  let missing1;
                  if (
                    (data2.days === undefined && (missing1 = 'days')) ||
                    (data2.bytesPerDay === undefined &&
                      (missing1 = 'bytesPerDay')) ||
                    (data2.samples === undefined && (missing1 = 'samples'))
                  ) {
                    const err0 = {
                      instancePath: instancePath + '/forecast',
                      schemaPath: '#/definitions/UsageForecast/required',
                      keyword: 'required',
                      params: { missingProperty: missing1 },
                      message: "must have required property '" + missing1 + "'",
                    };
                    if (vErrors === null) {
                      vErrors = [err0];
                    } else {
                      vErrors.push(err0);
                    }
                    errors++;
                  } else {
                    const _errs11 = errors;
                    for (const key1 in data2) {
                      if (!(
                        key1 === 'bytesPerDay' ||
                        key1 === 'days' ||
                        key1 === 'samples'
                      )) {
                        const err1 = {
                          instancePath: instancePath + '/forecast',
                          schemaPath:
                            '#/definitions/UsageForecast/additionalProperties',
                          keyword: 'additionalProperties',
                          params: { additionalProperty: key1 },
                          message: 'must NOT have additional properties',
                        };
                        if (vErrors === null) {
                          vErrors = [err1];
                        } else {
                          vErrors.push(err1);
                        }
                        errors++;
                        break;
                      }
                    }
                    if (_errs11 === errors) {
                      if (data2.bytesPerDay !== undefined) {
                        const _errs12 = errors;
                        if (typeof data2.bytesPerDay !== 'string') {
                          const err2 = {
                            instancePath:
                              instancePath + '/forecast/bytesPerDay',
                            schemaPath:
                              '#/definitions/UsageForecast/properties/bytesPerDay/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          };
                          if (vErrors === null) {
                            vErrors = [err2];
                          } else {
                            vErrors.push(err2);
                          }
                          errors++;
                        }
                        var valid4 = _errs12 === errors;
                      } else {
                        var valid4 = true;
                      }
                      if (valid4) {
                        if (data2.days !== undefined) {
                          let data4 = data2.days;
                          const _errs14 = errors;
                          if (!(
                            typeof data4 == 'number' &&
                            !(data4 % 1) &&
                            !isNaN(data4)
                          )) {
                            const err3 = {
                              instancePath: instancePath + '/forecast/days',
                              schemaPath:
                                '#/definitions/UsageForecast/properties/days/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            };
                            if (vErrors === null) {
                              vErrors = [err3];
                            } else {
                              vErrors.push(err3);
                            }
                            errors++;
                          }
                          if (errors === _errs14) {
                            if (typeof data4 == 'number') {
                              if (data4 < 0 || isNaN(data4)) {
                                const err4 = {
                                  instancePath: instancePath + '/forecast/days',
                                  schemaPath:
                                    '#/definitions/UsageForecast/properties/days/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                };
                                if (vErrors === null) {
                                  vErrors = [err4];
                                } else {
                                  vErrors.push(err4);
                                }
                                errors++;
                              }
                            }
                          }
                          var valid4 = _errs14 === errors;
                        } else {
                          var valid4 = true;
                        }
                        if (valid4) {
                          if (data2.samples !== undefined) {
                            let data5 = data2.samples;
                            const _errs16 = errors;
                            if (!(
                              typeof data5 == 'number' &&
                              !(data5 % 1) &&
                              !isNaN(data5)
                            )) {
                              const err5 = {
                                instancePath:
                                  instancePath + '/forecast/samples',
                                schemaPath:
                                  '#/definitions/UsageForecast/properties/samples/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              };
                              if (vErrors === null) {
                                vErrors = [err5];
                              } else {
                                vErrors.push(err5);
                              }
                              errors++;
                            }
                            if (errors === _errs16) {
                              if (typeof data5 == 'number') {
                                if (data5 < 0 || isNaN(data5)) {
                                  const err6 = {
                                    instancePath:
                                      instancePath + '/forecast/samples',
                                    schemaPath:
                                      '#/definitions/UsageForecast/properties/samples/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 0 },
                                    message: 'must be >= 0',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err6];
                                  } else {
                                    vErrors.push(err6);
                                  }
                                  errors++;
                                }
                              }
                            }
                            var valid4 = _errs16 === errors;
                          } else {
                            var valid4 = true;
                          }
                        }
                      }
                    }
                  }
                } else {
                  const err7 = {
                    instancePath: instancePath + '/forecast',
                    schemaPath: '#/definitions/UsageForecast/type',
                    keyword: 'type',
                    params: { type: 'object' },
                    message: 'must be object',
                  };
                  if (vErrors === null) {
                    vErrors = [err7];
                  } else {
                    vErrors.push(err7);
                  }
                  errors++;
                }
              }
              var _valid0 = _errs8 === errors;
              valid2 = valid2 || _valid0;
              if (!valid2) {
                const _errs18 = errors;
                if (data2 !== null) {
                  const err8 = {
                    instancePath: instancePath + '/forecast',
                    schemaPath: '#/properties/forecast/anyOf/1/type',
                    keyword: 'type',
                    params: { type: 'null' },
                    message: 'must be null',
                  };
                  if (vErrors === null) {
                    vErrors = [err8];
                  } else {
                    vErrors.push(err8);
                  }
                  errors++;
                }
                var _valid0 = _errs18 === errors;
                valid2 = valid2 || _valid0;
              }
              if (!valid2) {
                const err9 = {
                  instancePath: instancePath + '/forecast',
                  schemaPath: '#/properties/forecast/anyOf',
                  keyword: 'anyOf',
                  params: {},
                  message: 'must match a schema in anyOf',
                };
                if (vErrors === null) {
                  vErrors = [err9];
                } else {
                  vErrors.push(err9);
                }
                errors++;
                validate31.errors = vErrors;
                return false;
              } else {
                errors = _errs7;
                if (vErrors !== null) {
                  if (_errs7) {
                    vErrors.length = _errs7;
                  } else {
                    vErrors = null;
                  }
                }
              }
              var valid0 = _errs6 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate31.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate31.errors = vErrors;
  return errors === 0;
}
const schema42 = {
  type: 'object',
  properties: {
    allocated: { type: ['string', 'null'] },
    bytes: { type: 'string' },
    categories: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageCategoryView' },
    },
    directories: { type: ['string', 'null'] },
    excluded: { type: 'string' },
    files: { type: 'string' },
    finishedAt: { type: ['integer', 'null'], format: 'int64' },
    id: { type: 'string' },
    label: { type: 'string' },
    partial: { type: 'boolean' },
    policy: { type: ['string', 'null'] },
    root: { $ref: '#/definitions/BrowsePath' },
    rootIdentity: { type: ['string', 'null'] },
    startedAt: { type: 'integer', format: 'int64' },
    state: { type: 'string' },
    volumeAvailable: { type: ['string', 'null'] },
    volumeTotal: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: [
    'id',
    'root',
    'label',
    'startedAt',
    'bytes',
    'files',
    'excluded',
    'partial',
    'state',
  ],
};
const schema43 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    files: { type: 'string' },
    name: { type: 'string' },
  },
  additionalProperties: false,
  required: ['name', 'bytes', 'files'],
};
const schema44 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
function validate33(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.root === undefined && (missing0 = 'root')) ||
        (data.label === undefined && (missing0 = 'label')) ||
        (data.startedAt === undefined && (missing0 = 'startedAt')) ||
        (data.bytes === undefined && (missing0 = 'bytes')) ||
        (data.files === undefined && (missing0 = 'files')) ||
        (data.excluded === undefined && (missing0 = 'excluded')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.state === undefined && (missing0 = 'state'))
      ) {
        validate33.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema42.properties, key0)) {
            validate33.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.allocated !== undefined) {
            let data0 = data.allocated;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate33.errors = [
                {
                  instancePath: instancePath + '/allocated',
                  schemaPath: '#/properties/allocated/type',
                  keyword: 'type',
                  params: { type: schema42.properties.allocated.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bytes !== undefined) {
              const _errs4 = errors;
              if (typeof data.bytes !== 'string') {
                validate33.errors = [
                  {
                    instancePath: instancePath + '/bytes',
                    schemaPath: '#/properties/bytes/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.categories !== undefined) {
                let data2 = data.categories;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data2)) {
                    var valid1 = true;
                    const len0 = data2.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      let data3 = data2[i0];
                      const _errs8 = errors;
                      const _errs9 = errors;
                      if (errors === _errs9) {
                        if (
                          data3 &&
                          typeof data3 == 'object' &&
                          !Array.isArray(data3)
                        ) {
                          let missing1;
                          if (
                            (data3.name === undefined && (missing1 = 'name')) ||
                            (data3.bytes === undefined &&
                              (missing1 = 'bytes')) ||
                            (data3.files === undefined && (missing1 = 'files'))
                          ) {
                            validate33.errors = [
                              {
                                instancePath:
                                  instancePath + '/categories/' + i0,
                                schemaPath:
                                  '#/definitions/UsageCategoryView/required',
                                keyword: 'required',
                                params: { missingProperty: missing1 },
                                message:
                                  "must have required property '" +
                                  missing1 +
                                  "'",
                              },
                            ];
                            return false;
                          } else {
                            const _errs11 = errors;
                            for (const key1 in data3) {
                              if (!(
                                key1 === 'bytes' ||
                                key1 === 'files' ||
                                key1 === 'name'
                              )) {
                                validate33.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/categories/' + i0,
                                    schemaPath:
                                      '#/definitions/UsageCategoryView/additionalProperties',
                                    keyword: 'additionalProperties',
                                    params: { additionalProperty: key1 },
                                    message:
                                      'must NOT have additional properties',
                                  },
                                ];
                                return false;
                                break;
                              }
                            }
                            if (_errs11 === errors) {
                              if (data3.bytes !== undefined) {
                                const _errs12 = errors;
                                if (typeof data3.bytes !== 'string') {
                                  validate33.errors = [
                                    {
                                      instancePath:
                                        instancePath +
                                        '/categories/' +
                                        i0 +
                                        '/bytes',
                                      schemaPath:
                                        '#/definitions/UsageCategoryView/properties/bytes/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    },
                                  ];
                                  return false;
                                }
                                var valid3 = _errs12 === errors;
                              } else {
                                var valid3 = true;
                              }
                              if (valid3) {
                                if (data3.files !== undefined) {
                                  const _errs14 = errors;
                                  if (typeof data3.files !== 'string') {
                                    validate33.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/categories/' +
                                          i0 +
                                          '/files',
                                        schemaPath:
                                          '#/definitions/UsageCategoryView/properties/files/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid3 = _errs14 === errors;
                                } else {
                                  var valid3 = true;
                                }
                                if (valid3) {
                                  if (data3.name !== undefined) {
                                    const _errs16 = errors;
                                    if (typeof data3.name !== 'string') {
                                      validate33.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/categories/' +
                                            i0 +
                                            '/name',
                                          schemaPath:
                                            '#/definitions/UsageCategoryView/properties/name/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid3 = _errs16 === errors;
                                  } else {
                                    var valid3 = true;
                                  }
                                }
                              }
                            }
                          }
                        } else {
                          validate33.errors = [
                            {
                              instancePath: instancePath + '/categories/' + i0,
                              schemaPath:
                                '#/definitions/UsageCategoryView/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
                            },
                          ];
                          return false;
                        }
                      }
                      var valid1 = _errs8 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  } else {
                    validate33.errors = [
                      {
                        instancePath: instancePath + '/categories',
                        schemaPath: '#/properties/categories/type',
                        keyword: 'type',
                        params: { type: 'array' },
                        message: 'must be array',
                      },
                    ];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.directories !== undefined) {
                  let data7 = data.directories;
                  const _errs18 = errors;
                  if (typeof data7 !== 'string' && data7 !== null) {
                    validate33.errors = [
                      {
                        instancePath: instancePath + '/directories',
                        schemaPath: '#/properties/directories/type',
                        keyword: 'type',
                        params: { type: schema42.properties.directories.type },
                        message: 'must be string,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.excluded !== undefined) {
                    const _errs20 = errors;
                    if (typeof data.excluded !== 'string') {
                      validate33.errors = [
                        {
                          instancePath: instancePath + '/excluded',
                          schemaPath: '#/properties/excluded/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs20 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.files !== undefined) {
                      const _errs22 = errors;
                      if (typeof data.files !== 'string') {
                        validate33.errors = [
                          {
                            instancePath: instancePath + '/files',
                            schemaPath: '#/properties/files/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs22 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.finishedAt !== undefined) {
                        let data10 = data.finishedAt;
                        const _errs24 = errors;
                        if (
                          !(
                            typeof data10 == 'number' &&
                            !(data10 % 1) &&
                            !isNaN(data10)
                          ) &&
                          data10 !== null
                        ) {
                          validate33.errors = [
                            {
                              instancePath: instancePath + '/finishedAt',
                              schemaPath: '#/properties/finishedAt/type',
                              keyword: 'type',
                              params: {
                                type: schema42.properties.finishedAt.type,
                              },
                              message: 'must be integer,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs24 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.id !== undefined) {
                          const _errs26 = errors;
                          if (typeof data.id !== 'string') {
                            validate33.errors = [
                              {
                                instancePath: instancePath + '/id',
                                schemaPath: '#/properties/id/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs26 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.label !== undefined) {
                            const _errs28 = errors;
                            if (typeof data.label !== 'string') {
                              validate33.errors = [
                                {
                                  instancePath: instancePath + '/label',
                                  schemaPath: '#/properties/label/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs28 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.partial !== undefined) {
                              const _errs30 = errors;
                              if (typeof data.partial !== 'boolean') {
                                validate33.errors = [
                                  {
                                    instancePath: instancePath + '/partial',
                                    schemaPath: '#/properties/partial/type',
                                    keyword: 'type',
                                    params: { type: 'boolean' },
                                    message: 'must be boolean',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs30 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.policy !== undefined) {
                                let data14 = data.policy;
                                const _errs32 = errors;
                                if (
                                  typeof data14 !== 'string' &&
                                  data14 !== null
                                ) {
                                  validate33.errors = [
                                    {
                                      instancePath: instancePath + '/policy',
                                      schemaPath: '#/properties/policy/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema42.properties.policy.type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs32 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.root !== undefined) {
                                  let data15 = data.root;
                                  const _errs34 = errors;
                                  const _errs36 = errors;
                                  let valid5 = false;
                                  let passing0 = null;
                                  const _errs37 = errors;
                                  if (errors === _errs37) {
                                    if (
                                      data15 &&
                                      typeof data15 == 'object' &&
                                      !Array.isArray(data15)
                                    ) {
                                      let missing2;
                                      if (
                                        data15.Unix === undefined &&
                                        (missing2 = 'Unix')
                                      ) {
                                        const err0 = {
                                          instancePath: instancePath + '/root',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/required',
                                          keyword: 'required',
                                          params: { missingProperty: missing2 },
                                          message:
                                            "must have required property '" +
                                            missing2 +
                                            "'",
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err0];
                                        } else {
                                          vErrors.push(err0);
                                        }
                                        errors++;
                                      } else {
                                        const _errs39 = errors;
                                        for (const key2 in data15) {
                                          if (!(key2 === 'Unix')) {
                                            const err1 = {
                                              instancePath:
                                                instancePath + '/root',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                              keyword: 'additionalProperties',
                                              params: {
                                                additionalProperty: key2,
                                              },
                                              message:
                                                'must NOT have additional properties',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err1];
                                            } else {
                                              vErrors.push(err1);
                                            }
                                            errors++;
                                            break;
                                          }
                                        }
                                        if (_errs39 === errors) {
                                          if (data15.Unix !== undefined) {
                                            let data16 = data15.Unix;
                                            const _errs40 = errors;
                                            if (errors === _errs40) {
                                              if (Array.isArray(data16)) {
                                                var valid7 = true;
                                                const len1 = data16.length;
                                                for (
                                                  let i1 = 0;
                                                  i1 < len1;
                                                  i1++
                                                ) {
                                                  let data17 = data16[i1];
                                                  const _errs42 = errors;
                                                  if (!(
                                                    typeof data17 == 'number' &&
                                                    !(data17 % 1) &&
                                                    !isNaN(data17)
                                                  )) {
                                                    const err2 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/root/Unix/' +
                                                        i1,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: 'integer',
                                                      },
                                                      message:
                                                        'must be integer',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err2];
                                                    } else {
                                                      vErrors.push(err2);
                                                    }
                                                    errors++;
                                                  }
                                                  if (errors === _errs42) {
                                                    if (
                                                      typeof data17 == 'number'
                                                    ) {
                                                      if (
                                                        data17 > 255 ||
                                                        isNaN(data17)
                                                      ) {
                                                        const err3 = {
                                                          instancePath:
                                                            instancePath +
                                                            '/root/Unix/' +
                                                            i1,
                                                          schemaPath:
                                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                          keyword: 'maximum',
                                                          params: {
                                                            comparison: '<=',
                                                            limit: 255,
                                                          },
                                                          message:
                                                            'must be <= 255',
                                                        };
                                                        if (vErrors === null) {
                                                          vErrors = [err3];
                                                        } else {
                                                          vErrors.push(err3);
                                                        }
                                                        errors++;
                                                      } else {
                                                        if (
                                                          data17 < 0 ||
                                                          isNaN(data17)
                                                        ) {
                                                          const err4 = {
                                                            instancePath:
                                                              instancePath +
                                                              '/root/Unix/' +
                                                              i1,
                                                            schemaPath:
                                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                            keyword: 'minimum',
                                                            params: {
                                                              comparison: '>=',
                                                              limit: 0,
                                                            },
                                                            message:
                                                              'must be >= 0',
                                                          };
                                                          if (
                                                            vErrors === null
                                                          ) {
                                                            vErrors = [err4];
                                                          } else {
                                                            vErrors.push(err4);
                                                          }
                                                          errors++;
                                                        }
                                                      }
                                                    }
                                                  }
                                                  var valid7 =
                                                    _errs42 === errors;
                                                  if (!valid7) {
                                                    break;
                                                  }
                                                }
                                              } else {
                                                const err5 = {
                                                  instancePath:
                                                    instancePath + '/root/Unix',
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                                  keyword: 'type',
                                                  params: { type: 'array' },
                                                  message: 'must be array',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err5];
                                                } else {
                                                  vErrors.push(err5);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                      }
                                    } else {
                                      const err6 = {
                                        instancePath: instancePath + '/root',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/type',
                                        keyword: 'type',
                                        params: { type: 'object' },
                                        message: 'must be object',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err6];
                                      } else {
                                        vErrors.push(err6);
                                      }
                                      errors++;
                                    }
                                  }
                                  var _valid0 = _errs37 === errors;
                                  if (_valid0) {
                                    valid5 = true;
                                    passing0 = 0;
                                  }
                                  const _errs44 = errors;
                                  if (errors === _errs44) {
                                    if (
                                      data15 &&
                                      typeof data15 == 'object' &&
                                      !Array.isArray(data15)
                                    ) {
                                      let missing3;
                                      if (
                                        data15.Windows === undefined &&
                                        (missing3 = 'Windows')
                                      ) {
                                        const err7 = {
                                          instancePath: instancePath + '/root',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/required',
                                          keyword: 'required',
                                          params: { missingProperty: missing3 },
                                          message:
                                            "must have required property '" +
                                            missing3 +
                                            "'",
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err7];
                                        } else {
                                          vErrors.push(err7);
                                        }
                                        errors++;
                                      } else {
                                        const _errs46 = errors;
                                        for (const key3 in data15) {
                                          if (!(key3 === 'Windows')) {
                                            const err8 = {
                                              instancePath:
                                                instancePath + '/root',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                              keyword: 'additionalProperties',
                                              params: {
                                                additionalProperty: key3,
                                              },
                                              message:
                                                'must NOT have additional properties',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err8];
                                            } else {
                                              vErrors.push(err8);
                                            }
                                            errors++;
                                            break;
                                          }
                                        }
                                        if (_errs46 === errors) {
                                          if (data15.Windows !== undefined) {
                                            let data18 = data15.Windows;
                                            const _errs47 = errors;
                                            if (errors === _errs47) {
                                              if (Array.isArray(data18)) {
                                                var valid9 = true;
                                                const len2 = data18.length;
                                                for (
                                                  let i2 = 0;
                                                  i2 < len2;
                                                  i2++
                                                ) {
                                                  let data19 = data18[i2];
                                                  const _errs49 = errors;
                                                  if (!(
                                                    typeof data19 == 'number' &&
                                                    !(data19 % 1) &&
                                                    !isNaN(data19)
                                                  )) {
                                                    const err9 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/root/Windows/' +
                                                        i2,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: 'integer',
                                                      },
                                                      message:
                                                        'must be integer',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err9];
                                                    } else {
                                                      vErrors.push(err9);
                                                    }
                                                    errors++;
                                                  }
                                                  if (errors === _errs49) {
                                                    if (
                                                      typeof data19 == 'number'
                                                    ) {
                                                      if (
                                                        data19 > 65535 ||
                                                        isNaN(data19)
                                                      ) {
                                                        const err10 = {
                                                          instancePath:
                                                            instancePath +
                                                            '/root/Windows/' +
                                                            i2,
                                                          schemaPath:
                                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                          keyword: 'maximum',
                                                          params: {
                                                            comparison: '<=',
                                                            limit: 65535,
                                                          },
                                                          message:
                                                            'must be <= 65535',
                                                        };
                                                        if (vErrors === null) {
                                                          vErrors = [err10];
                                                        } else {
                                                          vErrors.push(err10);
                                                        }
                                                        errors++;
                                                      } else {
                                                        if (
                                                          data19 < 0 ||
                                                          isNaN(data19)
                                                        ) {
                                                          const err11 = {
                                                            instancePath:
                                                              instancePath +
                                                              '/root/Windows/' +
                                                              i2,
                                                            schemaPath:
                                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                            keyword: 'minimum',
                                                            params: {
                                                              comparison: '>=',
                                                              limit: 0,
                                                            },
                                                            message:
                                                              'must be >= 0',
                                                          };
                                                          if (
                                                            vErrors === null
                                                          ) {
                                                            vErrors = [err11];
                                                          } else {
                                                            vErrors.push(err11);
                                                          }
                                                          errors++;
                                                        }
                                                      }
                                                    }
                                                  }
                                                  var valid9 =
                                                    _errs49 === errors;
                                                  if (!valid9) {
                                                    break;
                                                  }
                                                }
                                              } else {
                                                const err12 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/root/Windows',
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                                  keyword: 'type',
                                                  params: { type: 'array' },
                                                  message: 'must be array',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err12];
                                                } else {
                                                  vErrors.push(err12);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                      }
                                    } else {
                                      const err13 = {
                                        instancePath: instancePath + '/root',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/type',
                                        keyword: 'type',
                                        params: { type: 'object' },
                                        message: 'must be object',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err13];
                                      } else {
                                        vErrors.push(err13);
                                      }
                                      errors++;
                                    }
                                  }
                                  var _valid0 = _errs44 === errors;
                                  if (_valid0 && valid5) {
                                    valid5 = false;
                                    passing0 = [passing0, 1];
                                  } else {
                                    if (_valid0) {
                                      valid5 = true;
                                      passing0 = 1;
                                    }
                                  }
                                  if (!valid5) {
                                    const err14 = {
                                      instancePath: instancePath + '/root',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf',
                                      keyword: 'oneOf',
                                      params: { passingSchemas: passing0 },
                                      message:
                                        'must match exactly one schema in oneOf',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err14];
                                    } else {
                                      vErrors.push(err14);
                                    }
                                    errors++;
                                    validate33.errors = vErrors;
                                    return false;
                                  } else {
                                    errors = _errs36;
                                    if (vErrors !== null) {
                                      if (_errs36) {
                                        vErrors.length = _errs36;
                                      } else {
                                        vErrors = null;
                                      }
                                    }
                                  }
                                  var valid0 = _errs34 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.rootIdentity !== undefined) {
                                    let data20 = data.rootIdentity;
                                    const _errs51 = errors;
                                    if (
                                      typeof data20 !== 'string' &&
                                      data20 !== null
                                    ) {
                                      validate33.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/rootIdentity',
                                          schemaPath:
                                            '#/properties/rootIdentity/type',
                                          keyword: 'type',
                                          params: {
                                            type: schema42.properties
                                              .rootIdentity.type,
                                          },
                                          message: 'must be string,null',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid0 = _errs51 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.startedAt !== undefined) {
                                      let data21 = data.startedAt;
                                      const _errs53 = errors;
                                      if (!(
                                        typeof data21 == 'number' &&
                                        !(data21 % 1) &&
                                        !isNaN(data21)
                                      )) {
                                        validate33.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/startedAt',
                                            schemaPath:
                                              '#/properties/startedAt/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid0 = _errs53 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (data.state !== undefined) {
                                        const _errs55 = errors;
                                        if (typeof data.state !== 'string') {
                                          validate33.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/state',
                                              schemaPath:
                                                '#/properties/state/type',
                                              keyword: 'type',
                                              params: { type: 'string' },
                                              message: 'must be string',
                                            },
                                          ];
                                          return false;
                                        }
                                        var valid0 = _errs55 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (
                                          data.volumeAvailable !== undefined
                                        ) {
                                          let data23 = data.volumeAvailable;
                                          const _errs57 = errors;
                                          if (
                                            typeof data23 !== 'string' &&
                                            data23 !== null
                                          ) {
                                            validate33.errors = [
                                              {
                                                instancePath:
                                                  instancePath +
                                                  '/volumeAvailable',
                                                schemaPath:
                                                  '#/properties/volumeAvailable/type',
                                                keyword: 'type',
                                                params: {
                                                  type: schema42.properties
                                                    .volumeAvailable.type,
                                                },
                                                message: 'must be string,null',
                                              },
                                            ];
                                            return false;
                                          }
                                          var valid0 = _errs57 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                        if (valid0) {
                                          if (data.volumeTotal !== undefined) {
                                            let data24 = data.volumeTotal;
                                            const _errs59 = errors;
                                            if (
                                              typeof data24 !== 'string' &&
                                              data24 !== null
                                            ) {
                                              validate33.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/volumeTotal',
                                                  schemaPath:
                                                    '#/properties/volumeTotal/type',
                                                  keyword: 'type',
                                                  params: {
                                                    type: schema42.properties
                                                      .volumeTotal.type,
                                                  },
                                                  message:
                                                    'must be string,null',
                                                },
                                              ];
                                              return false;
                                            }
                                            var valid0 = _errs59 === errors;
                                          } else {
                                            var valid0 = true;
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate33.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate33.errors = vErrors;
  return errors === 0;
}
function validate30(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (data.scans === undefined && (missing0 = 'scans')) {
        validate30.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'growth' || key0 === 'scans')) {
            validate30.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.growth !== undefined) {
            let data0 = data.growth;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate31(data0[i0], {
                      instancePath: instancePath + '/growth/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate31.errors
                        : vErrors.concat(validate31.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate30.errors = [
                  {
                    instancePath: instancePath + '/growth',
                    schemaPath: '#/properties/growth/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.scans !== undefined) {
              let data2 = data.scans;
              const _errs5 = errors;
              if (errors === _errs5) {
                if (Array.isArray(data2)) {
                  var valid2 = true;
                  const len1 = data2.length;
                  for (let i1 = 0; i1 < len1; i1++) {
                    const _errs7 = errors;
                    if (
                      !validate33(data2[i1], {
                        instancePath: instancePath + '/scans/' + i1,
                        parentData: data2,
                        parentDataProperty: i1,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate33.errors
                          : vErrors.concat(validate33.errors);
                      errors = vErrors.length;
                    }
                    var valid2 = _errs7 === errors;
                    if (!valid2) {
                      break;
                    }
                  }
                } else {
                  validate30.errors = [
                    {
                      instancePath: instancePath + '/scans',
                      schemaPath: '#/properties/scans/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate30.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate30.errors = vErrors;
  return errors === 0;
}
export const validateBrowse = validate35;
const schema45 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'BrowsePage',
  type: 'object',
  properties: {
    entries: { type: 'array', items: { $ref: '#/definitions/BrowseEntry' } },
    errors: { type: 'string' },
    location: { type: 'string' },
    offset: { type: 'integer', format: 'uint', minimum: 0 },
    parent: { anyOf: [{ $ref: '#/definitions/BrowsePath' }, { type: 'null' }] },
    partial: { type: 'boolean' },
    path: { $ref: '#/definitions/BrowsePath' },
    provider: {
      anyOf: [{ $ref: '#/definitions/StorageProvider' }, { type: 'null' }],
    },
    snapshot: { type: 'string' },
    total: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'snapshot',
    'location',
    'path',
    'entries',
    'offset',
    'total',
    'partial',
    'errors',
  ],
  definitions: {
    Availability: {
      type: 'string',
      enum: ['Local', 'CloudOnly', 'Pinned', 'SyncError', 'Syncing', 'Unknown'],
    },
    BrowseEntry: {
      type: 'object',
      properties: {
        availability: {
          anyOf: [{ $ref: '#/definitions/Availability' }, { type: 'null' }],
        },
        bytes: { type: ['string', 'null'] },
        cloudReview: {
          anyOf: [{ $ref: '#/definitions/CloudReview' }, { type: 'null' }],
        },
        created: { type: ['integer', 'null'], format: 'int64' },
        error: { type: ['string', 'null'] },
        id: { type: 'string' },
        kind: { type: 'string' },
        modified: { type: ['integer', 'null'], format: 'int64' },
        name: { type: 'string' },
        path: { $ref: '#/definitions/BrowsePath' },
        permissions: { type: ['string', 'null'], default: null },
        readOnly: { type: ['boolean', 'null'] },
      },
      additionalProperties: false,
      required: ['id', 'name', 'path', 'kind'],
    },
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    CloudReview: { type: 'string', enum: ['Finder', 'Explorer'] },
    StorageProvider: {
      type: 'object',
      properties: {
        available: { type: ['string', 'null'] },
        availableSpace: { type: 'boolean' },
        delete: { type: 'boolean' },
        label: { type: 'string' },
        list: { type: 'boolean' },
        offlineAccess: { type: 'boolean' },
        preview: { type: 'boolean' },
        read: { type: 'boolean' },
        rename: { type: 'boolean' },
        search: { type: 'boolean' },
        trash: { type: 'boolean' },
        watch: { type: 'boolean' },
        write: { type: 'boolean' },
      },
      additionalProperties: false,
      required: [
        'label',
        'read',
        'write',
        'rename',
        'delete',
        'trash',
        'list',
        'watch',
        'search',
        'preview',
        'availableSpace',
        'offlineAccess',
      ],
    },
  },
};
const schema49 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
const schema52 = {
  type: 'object',
  properties: {
    available: { type: ['string', 'null'] },
    availableSpace: { type: 'boolean' },
    delete: { type: 'boolean' },
    label: { type: 'string' },
    list: { type: 'boolean' },
    offlineAccess: { type: 'boolean' },
    preview: { type: 'boolean' },
    read: { type: 'boolean' },
    rename: { type: 'boolean' },
    search: { type: 'boolean' },
    trash: { type: 'boolean' },
    watch: { type: 'boolean' },
    write: { type: 'boolean' },
  },
  additionalProperties: false,
  required: [
    'label',
    'read',
    'write',
    'rename',
    'delete',
    'trash',
    'list',
    'watch',
    'search',
    'preview',
    'availableSpace',
    'offlineAccess',
  ],
};
const schema46 = {
  type: 'object',
  properties: {
    availability: {
      anyOf: [{ $ref: '#/definitions/Availability' }, { type: 'null' }],
    },
    bytes: { type: ['string', 'null'] },
    cloudReview: {
      anyOf: [{ $ref: '#/definitions/CloudReview' }, { type: 'null' }],
    },
    created: { type: ['integer', 'null'], format: 'int64' },
    error: { type: ['string', 'null'] },
    id: { type: 'string' },
    kind: { type: 'string' },
    modified: { type: ['integer', 'null'], format: 'int64' },
    name: { type: 'string' },
    path: { $ref: '#/definitions/BrowsePath' },
    permissions: { type: ['string', 'null'], default: null },
    readOnly: { type: ['boolean', 'null'] },
  },
  additionalProperties: false,
  required: ['id', 'name', 'path', 'kind'],
};
const schema47 = {
  type: 'string',
  enum: ['Local', 'CloudOnly', 'Pinned', 'SyncError', 'Syncing', 'Unknown'],
};
const schema48 = { type: 'string', enum: ['Finder', 'Explorer'] };
function validate36(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.kind === undefined && (missing0 = 'kind'))
      ) {
        validate36.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema46.properties, key0)) {
            validate36.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.availability !== undefined) {
            let data0 = data.availability;
            const _errs2 = errors;
            const _errs3 = errors;
            let valid1 = false;
            const _errs4 = errors;
            if (typeof data0 !== 'string') {
              const err0 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/definitions/Availability/type',
                keyword: 'type',
                params: { type: 'string' },
                message: 'must be string',
              };
              if (vErrors === null) {
                vErrors = [err0];
              } else {
                vErrors.push(err0);
              }
              errors++;
            }
            if (!(
              data0 === 'Local' ||
              data0 === 'CloudOnly' ||
              data0 === 'Pinned' ||
              data0 === 'SyncError' ||
              data0 === 'Syncing' ||
              data0 === 'Unknown'
            )) {
              const err1 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/definitions/Availability/enum',
                keyword: 'enum',
                params: { allowedValues: schema47.enum },
                message: 'must be equal to one of the allowed values',
              };
              if (vErrors === null) {
                vErrors = [err1];
              } else {
                vErrors.push(err1);
              }
              errors++;
            }
            var _valid0 = _errs4 === errors;
            valid1 = valid1 || _valid0;
            if (!valid1) {
              const _errs7 = errors;
              if (data0 !== null) {
                const err2 = {
                  instancePath: instancePath + '/availability',
                  schemaPath: '#/properties/availability/anyOf/1/type',
                  keyword: 'type',
                  params: { type: 'null' },
                  message: 'must be null',
                };
                if (vErrors === null) {
                  vErrors = [err2];
                } else {
                  vErrors.push(err2);
                }
                errors++;
              }
              var _valid0 = _errs7 === errors;
              valid1 = valid1 || _valid0;
            }
            if (!valid1) {
              const err3 = {
                instancePath: instancePath + '/availability',
                schemaPath: '#/properties/availability/anyOf',
                keyword: 'anyOf',
                params: {},
                message: 'must match a schema in anyOf',
              };
              if (vErrors === null) {
                vErrors = [err3];
              } else {
                vErrors.push(err3);
              }
              errors++;
              validate36.errors = vErrors;
              return false;
            } else {
              errors = _errs3;
              if (vErrors !== null) {
                if (_errs3) {
                  vErrors.length = _errs3;
                } else {
                  vErrors = null;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bytes !== undefined) {
              let data1 = data.bytes;
              const _errs9 = errors;
              if (typeof data1 !== 'string' && data1 !== null) {
                validate36.errors = [
                  {
                    instancePath: instancePath + '/bytes',
                    schemaPath: '#/properties/bytes/type',
                    keyword: 'type',
                    params: { type: schema46.properties.bytes.type },
                    message: 'must be string,null',
                  },
                ];
                return false;
              }
              var valid0 = _errs9 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.cloudReview !== undefined) {
                let data2 = data.cloudReview;
                const _errs11 = errors;
                const _errs12 = errors;
                let valid3 = false;
                const _errs13 = errors;
                if (typeof data2 !== 'string') {
                  const err4 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/definitions/CloudReview/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  };
                  if (vErrors === null) {
                    vErrors = [err4];
                  } else {
                    vErrors.push(err4);
                  }
                  errors++;
                }
                if (!(data2 === 'Finder' || data2 === 'Explorer')) {
                  const err5 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/definitions/CloudReview/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema48.enum },
                    message: 'must be equal to one of the allowed values',
                  };
                  if (vErrors === null) {
                    vErrors = [err5];
                  } else {
                    vErrors.push(err5);
                  }
                  errors++;
                }
                var _valid1 = _errs13 === errors;
                valid3 = valid3 || _valid1;
                if (!valid3) {
                  const _errs16 = errors;
                  if (data2 !== null) {
                    const err6 = {
                      instancePath: instancePath + '/cloudReview',
                      schemaPath: '#/properties/cloudReview/anyOf/1/type',
                      keyword: 'type',
                      params: { type: 'null' },
                      message: 'must be null',
                    };
                    if (vErrors === null) {
                      vErrors = [err6];
                    } else {
                      vErrors.push(err6);
                    }
                    errors++;
                  }
                  var _valid1 = _errs16 === errors;
                  valid3 = valid3 || _valid1;
                }
                if (!valid3) {
                  const err7 = {
                    instancePath: instancePath + '/cloudReview',
                    schemaPath: '#/properties/cloudReview/anyOf',
                    keyword: 'anyOf',
                    params: {},
                    message: 'must match a schema in anyOf',
                  };
                  if (vErrors === null) {
                    vErrors = [err7];
                  } else {
                    vErrors.push(err7);
                  }
                  errors++;
                  validate36.errors = vErrors;
                  return false;
                } else {
                  errors = _errs12;
                  if (vErrors !== null) {
                    if (_errs12) {
                      vErrors.length = _errs12;
                    } else {
                      vErrors = null;
                    }
                  }
                }
                var valid0 = _errs11 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.created !== undefined) {
                  let data3 = data.created;
                  const _errs18 = errors;
                  if (
                    !(
                      typeof data3 == 'number' &&
                      !(data3 % 1) &&
                      !isNaN(data3)
                    ) &&
                    data3 !== null
                  ) {
                    validate36.errors = [
                      {
                        instancePath: instancePath + '/created',
                        schemaPath: '#/properties/created/type',
                        keyword: 'type',
                        params: { type: schema46.properties.created.type },
                        message: 'must be integer,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.error !== undefined) {
                    let data4 = data.error;
                    const _errs20 = errors;
                    if (typeof data4 !== 'string' && data4 !== null) {
                      validate36.errors = [
                        {
                          instancePath: instancePath + '/error',
                          schemaPath: '#/properties/error/type',
                          keyword: 'type',
                          params: { type: schema46.properties.error.type },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs20 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.id !== undefined) {
                      const _errs22 = errors;
                      if (typeof data.id !== 'string') {
                        validate36.errors = [
                          {
                            instancePath: instancePath + '/id',
                            schemaPath: '#/properties/id/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs22 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.kind !== undefined) {
                        const _errs24 = errors;
                        if (typeof data.kind !== 'string') {
                          validate36.errors = [
                            {
                              instancePath: instancePath + '/kind',
                              schemaPath: '#/properties/kind/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs24 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.modified !== undefined) {
                          let data7 = data.modified;
                          const _errs26 = errors;
                          if (
                            !(
                              typeof data7 == 'number' &&
                              !(data7 % 1) &&
                              !isNaN(data7)
                            ) &&
                            data7 !== null
                          ) {
                            validate36.errors = [
                              {
                                instancePath: instancePath + '/modified',
                                schemaPath: '#/properties/modified/type',
                                keyword: 'type',
                                params: {
                                  type: schema46.properties.modified.type,
                                },
                                message: 'must be integer,null',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs26 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.name !== undefined) {
                            const _errs28 = errors;
                            if (typeof data.name !== 'string') {
                              validate36.errors = [
                                {
                                  instancePath: instancePath + '/name',
                                  schemaPath: '#/properties/name/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs28 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.path !== undefined) {
                              let data9 = data.path;
                              const _errs30 = errors;
                              const _errs32 = errors;
                              let valid6 = false;
                              let passing0 = null;
                              const _errs33 = errors;
                              if (errors === _errs33) {
                                if (
                                  data9 &&
                                  typeof data9 == 'object' &&
                                  !Array.isArray(data9)
                                ) {
                                  let missing1;
                                  if (
                                    data9.Unix === undefined &&
                                    (missing1 = 'Unix')
                                  ) {
                                    const err8 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/required',
                                      keyword: 'required',
                                      params: { missingProperty: missing1 },
                                      message:
                                        "must have required property '" +
                                        missing1 +
                                        "'",
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err8];
                                    } else {
                                      vErrors.push(err8);
                                    }
                                    errors++;
                                  } else {
                                    const _errs35 = errors;
                                    for (const key1 in data9) {
                                      if (!(key1 === 'Unix')) {
                                        const err9 = {
                                          instancePath: instancePath + '/path',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                          keyword: 'additionalProperties',
                                          params: { additionalProperty: key1 },
                                          message:
                                            'must NOT have additional properties',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err9];
                                        } else {
                                          vErrors.push(err9);
                                        }
                                        errors++;
                                        break;
                                      }
                                    }
                                    if (_errs35 === errors) {
                                      if (data9.Unix !== undefined) {
                                        let data10 = data9.Unix;
                                        const _errs36 = errors;
                                        if (errors === _errs36) {
                                          if (Array.isArray(data10)) {
                                            var valid8 = true;
                                            const len0 = data10.length;
                                            for (let i0 = 0; i0 < len0; i0++) {
                                              let data11 = data10[i0];
                                              const _errs38 = errors;
                                              if (!(
                                                typeof data11 == 'number' &&
                                                !(data11 % 1) &&
                                                !isNaN(data11)
                                              )) {
                                                const err10 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Unix/' +
                                                    i0,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                                  keyword: 'type',
                                                  params: { type: 'integer' },
                                                  message: 'must be integer',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err10];
                                                } else {
                                                  vErrors.push(err10);
                                                }
                                                errors++;
                                              }
                                              if (errors === _errs38) {
                                                if (typeof data11 == 'number') {
                                                  if (
                                                    data11 > 255 ||
                                                    isNaN(data11)
                                                  ) {
                                                    const err11 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Unix/' +
                                                        i0,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                      keyword: 'maximum',
                                                      params: {
                                                        comparison: '<=',
                                                        limit: 255,
                                                      },
                                                      message: 'must be <= 255',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err11];
                                                    } else {
                                                      vErrors.push(err11);
                                                    }
                                                    errors++;
                                                  } else {
                                                    if (
                                                      data11 < 0 ||
                                                      isNaN(data11)
                                                    ) {
                                                      const err12 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/path/Unix/' +
                                                          i0,
                                                        schemaPath:
                                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                        keyword: 'minimum',
                                                        params: {
                                                          comparison: '>=',
                                                          limit: 0,
                                                        },
                                                        message: 'must be >= 0',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err12];
                                                      } else {
                                                        vErrors.push(err12);
                                                      }
                                                      errors++;
                                                    }
                                                  }
                                                }
                                              }
                                              var valid8 = _errs38 === errors;
                                              if (!valid8) {
                                                break;
                                              }
                                            }
                                          } else {
                                            const err13 = {
                                              instancePath:
                                                instancePath + '/path/Unix',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err13];
                                            } else {
                                              vErrors.push(err13);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                  }
                                } else {
                                  const err14 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/type',
                                    keyword: 'type',
                                    params: { type: 'object' },
                                    message: 'must be object',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err14];
                                  } else {
                                    vErrors.push(err14);
                                  }
                                  errors++;
                                }
                              }
                              var _valid2 = _errs33 === errors;
                              if (_valid2) {
                                valid6 = true;
                                passing0 = 0;
                              }
                              const _errs40 = errors;
                              if (errors === _errs40) {
                                if (
                                  data9 &&
                                  typeof data9 == 'object' &&
                                  !Array.isArray(data9)
                                ) {
                                  let missing2;
                                  if (
                                    data9.Windows === undefined &&
                                    (missing2 = 'Windows')
                                  ) {
                                    const err15 = {
                                      instancePath: instancePath + '/path',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/required',
                                      keyword: 'required',
                                      params: { missingProperty: missing2 },
                                      message:
                                        "must have required property '" +
                                        missing2 +
                                        "'",
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err15];
                                    } else {
                                      vErrors.push(err15);
                                    }
                                    errors++;
                                  } else {
                                    const _errs42 = errors;
                                    for (const key2 in data9) {
                                      if (!(key2 === 'Windows')) {
                                        const err16 = {
                                          instancePath: instancePath + '/path',
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                          keyword: 'additionalProperties',
                                          params: { additionalProperty: key2 },
                                          message:
                                            'must NOT have additional properties',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err16];
                                        } else {
                                          vErrors.push(err16);
                                        }
                                        errors++;
                                        break;
                                      }
                                    }
                                    if (_errs42 === errors) {
                                      if (data9.Windows !== undefined) {
                                        let data12 = data9.Windows;
                                        const _errs43 = errors;
                                        if (errors === _errs43) {
                                          if (Array.isArray(data12)) {
                                            var valid10 = true;
                                            const len1 = data12.length;
                                            for (let i1 = 0; i1 < len1; i1++) {
                                              let data13 = data12[i1];
                                              const _errs45 = errors;
                                              if (!(
                                                typeof data13 == 'number' &&
                                                !(data13 % 1) &&
                                                !isNaN(data13)
                                              )) {
                                                const err17 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Windows/' +
                                                    i1,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                                  keyword: 'type',
                                                  params: { type: 'integer' },
                                                  message: 'must be integer',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err17];
                                                } else {
                                                  vErrors.push(err17);
                                                }
                                                errors++;
                                              }
                                              if (errors === _errs45) {
                                                if (typeof data13 == 'number') {
                                                  if (
                                                    data13 > 65535 ||
                                                    isNaN(data13)
                                                  ) {
                                                    const err18 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/path/Windows/' +
                                                        i1,
                                                      schemaPath:
                                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                      keyword: 'maximum',
                                                      params: {
                                                        comparison: '<=',
                                                        limit: 65535,
                                                      },
                                                      message:
                                                        'must be <= 65535',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err18];
                                                    } else {
                                                      vErrors.push(err18);
                                                    }
                                                    errors++;
                                                  } else {
                                                    if (
                                                      data13 < 0 ||
                                                      isNaN(data13)
                                                    ) {
                                                      const err19 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/path/Windows/' +
                                                          i1,
                                                        schemaPath:
                                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                        keyword: 'minimum',
                                                        params: {
                                                          comparison: '>=',
                                                          limit: 0,
                                                        },
                                                        message: 'must be >= 0',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err19];
                                                      } else {
                                                        vErrors.push(err19);
                                                      }
                                                      errors++;
                                                    }
                                                  }
                                                }
                                              }
                                              var valid10 = _errs45 === errors;
                                              if (!valid10) {
                                                break;
                                              }
                                            }
                                          } else {
                                            const err20 = {
                                              instancePath:
                                                instancePath + '/path/Windows',
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err20];
                                            } else {
                                              vErrors.push(err20);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                  }
                                } else {
                                  const err21 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/type',
                                    keyword: 'type',
                                    params: { type: 'object' },
                                    message: 'must be object',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err21];
                                  } else {
                                    vErrors.push(err21);
                                  }
                                  errors++;
                                }
                              }
                              var _valid2 = _errs40 === errors;
                              if (_valid2 && valid6) {
                                valid6 = false;
                                passing0 = [passing0, 1];
                              } else {
                                if (_valid2) {
                                  valid6 = true;
                                  passing0 = 1;
                                }
                              }
                              if (!valid6) {
                                const err22 = {
                                  instancePath: instancePath + '/path',
                                  schemaPath: '#/definitions/BrowsePath/oneOf',
                                  keyword: 'oneOf',
                                  params: { passingSchemas: passing0 },
                                  message:
                                    'must match exactly one schema in oneOf',
                                };
                                if (vErrors === null) {
                                  vErrors = [err22];
                                } else {
                                  vErrors.push(err22);
                                }
                                errors++;
                                validate36.errors = vErrors;
                                return false;
                              } else {
                                errors = _errs32;
                                if (vErrors !== null) {
                                  if (_errs32) {
                                    vErrors.length = _errs32;
                                  } else {
                                    vErrors = null;
                                  }
                                }
                              }
                              var valid0 = _errs30 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.permissions !== undefined) {
                                let data14 = data.permissions;
                                const _errs47 = errors;
                                if (
                                  typeof data14 !== 'string' &&
                                  data14 !== null
                                ) {
                                  validate36.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/permissions',
                                      schemaPath:
                                        '#/properties/permissions/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema46.properties.permissions
                                          .type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs47 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.readOnly !== undefined) {
                                  let data15 = data.readOnly;
                                  const _errs49 = errors;
                                  if (
                                    typeof data15 !== 'boolean' &&
                                    data15 !== null
                                  ) {
                                    validate36.errors = [
                                      {
                                        instancePath:
                                          instancePath + '/readOnly',
                                        schemaPath:
                                          '#/properties/readOnly/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema46.properties.readOnly
                                            .type,
                                        },
                                        message: 'must be boolean,null',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs49 === errors;
                                } else {
                                  var valid0 = true;
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate36.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate36.errors = vErrors;
  return errors === 0;
}
function validate35(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.snapshot === undefined && (missing0 = 'snapshot')) ||
        (data.location === undefined && (missing0 = 'location')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.entries === undefined && (missing0 = 'entries')) ||
        (data.offset === undefined && (missing0 = 'offset')) ||
        (data.total === undefined && (missing0 = 'total')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.errors === undefined && (missing0 = 'errors'))
      ) {
        validate35.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema45.properties, key0)) {
            validate35.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.entries !== undefined) {
            let data0 = data.entries;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate36(data0[i0], {
                      instancePath: instancePath + '/entries/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate36.errors
                        : vErrors.concat(validate36.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate35.errors = [
                  {
                    instancePath: instancePath + '/entries',
                    schemaPath: '#/properties/entries/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.errors !== undefined) {
              const _errs5 = errors;
              if (typeof data.errors !== 'string') {
                validate35.errors = [
                  {
                    instancePath: instancePath + '/errors',
                    schemaPath: '#/properties/errors/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.location !== undefined) {
                const _errs7 = errors;
                if (typeof data.location !== 'string') {
                  validate35.errors = [
                    {
                      instancePath: instancePath + '/location',
                      schemaPath: '#/properties/location/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.offset !== undefined) {
                  let data4 = data.offset;
                  const _errs9 = errors;
                  if (!(
                    typeof data4 == 'number' &&
                    !(data4 % 1) &&
                    !isNaN(data4)
                  )) {
                    validate35.errors = [
                      {
                        instancePath: instancePath + '/offset',
                        schemaPath: '#/properties/offset/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs9) {
                    if (typeof data4 == 'number') {
                      if (data4 < 0 || isNaN(data4)) {
                        validate35.errors = [
                          {
                            instancePath: instancePath + '/offset',
                            schemaPath: '#/properties/offset/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.parent !== undefined) {
                    let data5 = data.parent;
                    const _errs11 = errors;
                    const _errs12 = errors;
                    let valid2 = false;
                    const _errs13 = errors;
                    const _errs15 = errors;
                    let valid4 = false;
                    let passing0 = null;
                    const _errs16 = errors;
                    if (errors === _errs16) {
                      if (
                        data5 &&
                        typeof data5 == 'object' &&
                        !Array.isArray(data5)
                      ) {
                        let missing1;
                        if (data5.Unix === undefined && (missing1 = 'Unix')) {
                          const err0 = {
                            instancePath: instancePath + '/parent',
                            schemaPath:
                              '#/definitions/BrowsePath/oneOf/0/required',
                            keyword: 'required',
                            params: { missingProperty: missing1 },
                            message:
                              "must have required property '" + missing1 + "'",
                          };
                          if (vErrors === null) {
                            vErrors = [err0];
                          } else {
                            vErrors.push(err0);
                          }
                          errors++;
                        } else {
                          const _errs18 = errors;
                          for (const key1 in data5) {
                            if (!(key1 === 'Unix')) {
                              const err1 = {
                                instancePath: instancePath + '/parent',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key1 },
                                message: 'must NOT have additional properties',
                              };
                              if (vErrors === null) {
                                vErrors = [err1];
                              } else {
                                vErrors.push(err1);
                              }
                              errors++;
                              break;
                            }
                          }
                          if (_errs18 === errors) {
                            if (data5.Unix !== undefined) {
                              let data6 = data5.Unix;
                              const _errs19 = errors;
                              if (errors === _errs19) {
                                if (Array.isArray(data6)) {
                                  var valid6 = true;
                                  const len1 = data6.length;
                                  for (let i1 = 0; i1 < len1; i1++) {
                                    let data7 = data6[i1];
                                    const _errs21 = errors;
                                    if (!(
                                      typeof data7 == 'number' &&
                                      !(data7 % 1) &&
                                      !isNaN(data7)
                                    )) {
                                      const err2 = {
                                        instancePath:
                                          instancePath + '/parent/Unix/' + i1,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                        keyword: 'type',
                                        params: { type: 'integer' },
                                        message: 'must be integer',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err2];
                                      } else {
                                        vErrors.push(err2);
                                      }
                                      errors++;
                                    }
                                    if (errors === _errs21) {
                                      if (typeof data7 == 'number') {
                                        if (data7 > 255 || isNaN(data7)) {
                                          const err3 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Unix/' +
                                              i1,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                            keyword: 'maximum',
                                            params: {
                                              comparison: '<=',
                                              limit: 255,
                                            },
                                            message: 'must be <= 255',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err3];
                                          } else {
                                            vErrors.push(err3);
                                          }
                                          errors++;
                                        } else {
                                          if (data7 < 0 || isNaN(data7)) {
                                            const err4 = {
                                              instancePath:
                                                instancePath +
                                                '/parent/Unix/' +
                                                i1,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err4];
                                            } else {
                                              vErrors.push(err4);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                    var valid6 = _errs21 === errors;
                                    if (!valid6) {
                                      break;
                                    }
                                  }
                                } else {
                                  const err5 = {
                                    instancePath: instancePath + '/parent/Unix',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err5];
                                  } else {
                                    vErrors.push(err5);
                                  }
                                  errors++;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        const err6 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        };
                        if (vErrors === null) {
                          vErrors = [err6];
                        } else {
                          vErrors.push(err6);
                        }
                        errors++;
                      }
                    }
                    var _valid1 = _errs16 === errors;
                    if (_valid1) {
                      valid4 = true;
                      passing0 = 0;
                    }
                    const _errs23 = errors;
                    if (errors === _errs23) {
                      if (
                        data5 &&
                        typeof data5 == 'object' &&
                        !Array.isArray(data5)
                      ) {
                        let missing2;
                        if (
                          data5.Windows === undefined &&
                          (missing2 = 'Windows')
                        ) {
                          const err7 = {
                            instancePath: instancePath + '/parent',
                            schemaPath:
                              '#/definitions/BrowsePath/oneOf/1/required',
                            keyword: 'required',
                            params: { missingProperty: missing2 },
                            message:
                              "must have required property '" + missing2 + "'",
                          };
                          if (vErrors === null) {
                            vErrors = [err7];
                          } else {
                            vErrors.push(err7);
                          }
                          errors++;
                        } else {
                          const _errs25 = errors;
                          for (const key2 in data5) {
                            if (!(key2 === 'Windows')) {
                              const err8 = {
                                instancePath: instancePath + '/parent',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                keyword: 'additionalProperties',
                                params: { additionalProperty: key2 },
                                message: 'must NOT have additional properties',
                              };
                              if (vErrors === null) {
                                vErrors = [err8];
                              } else {
                                vErrors.push(err8);
                              }
                              errors++;
                              break;
                            }
                          }
                          if (_errs25 === errors) {
                            if (data5.Windows !== undefined) {
                              let data8 = data5.Windows;
                              const _errs26 = errors;
                              if (errors === _errs26) {
                                if (Array.isArray(data8)) {
                                  var valid8 = true;
                                  const len2 = data8.length;
                                  for (let i2 = 0; i2 < len2; i2++) {
                                    let data9 = data8[i2];
                                    const _errs28 = errors;
                                    if (!(
                                      typeof data9 == 'number' &&
                                      !(data9 % 1) &&
                                      !isNaN(data9)
                                    )) {
                                      const err9 = {
                                        instancePath:
                                          instancePath +
                                          '/parent/Windows/' +
                                          i2,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                        keyword: 'type',
                                        params: { type: 'integer' },
                                        message: 'must be integer',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err9];
                                      } else {
                                        vErrors.push(err9);
                                      }
                                      errors++;
                                    }
                                    if (errors === _errs28) {
                                      if (typeof data9 == 'number') {
                                        if (data9 > 65535 || isNaN(data9)) {
                                          const err10 = {
                                            instancePath:
                                              instancePath +
                                              '/parent/Windows/' +
                                              i2,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                            keyword: 'maximum',
                                            params: {
                                              comparison: '<=',
                                              limit: 65535,
                                            },
                                            message: 'must be <= 65535',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err10];
                                          } else {
                                            vErrors.push(err10);
                                          }
                                          errors++;
                                        } else {
                                          if (data9 < 0 || isNaN(data9)) {
                                            const err11 = {
                                              instancePath:
                                                instancePath +
                                                '/parent/Windows/' +
                                                i2,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err11];
                                            } else {
                                              vErrors.push(err11);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                    }
                                    var valid8 = _errs28 === errors;
                                    if (!valid8) {
                                      break;
                                    }
                                  }
                                } else {
                                  const err12 = {
                                    instancePath:
                                      instancePath + '/parent/Windows',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err12];
                                  } else {
                                    vErrors.push(err12);
                                  }
                                  errors++;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        const err13 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                          keyword: 'type',
                          params: { type: 'object' },
                          message: 'must be object',
                        };
                        if (vErrors === null) {
                          vErrors = [err13];
                        } else {
                          vErrors.push(err13);
                        }
                        errors++;
                      }
                    }
                    var _valid1 = _errs23 === errors;
                    if (_valid1 && valid4) {
                      valid4 = false;
                      passing0 = [passing0, 1];
                    } else {
                      if (_valid1) {
                        valid4 = true;
                        passing0 = 1;
                      }
                    }
                    if (!valid4) {
                      const err14 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/definitions/BrowsePath/oneOf',
                        keyword: 'oneOf',
                        params: { passingSchemas: passing0 },
                        message: 'must match exactly one schema in oneOf',
                      };
                      if (vErrors === null) {
                        vErrors = [err14];
                      } else {
                        vErrors.push(err14);
                      }
                      errors++;
                    } else {
                      errors = _errs15;
                      if (vErrors !== null) {
                        if (_errs15) {
                          vErrors.length = _errs15;
                        } else {
                          vErrors = null;
                        }
                      }
                    }
                    var _valid0 = _errs13 === errors;
                    valid2 = valid2 || _valid0;
                    if (!valid2) {
                      const _errs30 = errors;
                      if (data5 !== null) {
                        const err15 = {
                          instancePath: instancePath + '/parent',
                          schemaPath: '#/properties/parent/anyOf/1/type',
                          keyword: 'type',
                          params: { type: 'null' },
                          message: 'must be null',
                        };
                        if (vErrors === null) {
                          vErrors = [err15];
                        } else {
                          vErrors.push(err15);
                        }
                        errors++;
                      }
                      var _valid0 = _errs30 === errors;
                      valid2 = valid2 || _valid0;
                    }
                    if (!valid2) {
                      const err16 = {
                        instancePath: instancePath + '/parent',
                        schemaPath: '#/properties/parent/anyOf',
                        keyword: 'anyOf',
                        params: {},
                        message: 'must match a schema in anyOf',
                      };
                      if (vErrors === null) {
                        vErrors = [err16];
                      } else {
                        vErrors.push(err16);
                      }
                      errors++;
                      validate35.errors = vErrors;
                      return false;
                    } else {
                      errors = _errs12;
                      if (vErrors !== null) {
                        if (_errs12) {
                          vErrors.length = _errs12;
                        } else {
                          vErrors = null;
                        }
                      }
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.partial !== undefined) {
                      const _errs32 = errors;
                      if (typeof data.partial !== 'boolean') {
                        validate35.errors = [
                          {
                            instancePath: instancePath + '/partial',
                            schemaPath: '#/properties/partial/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs32 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.path !== undefined) {
                        let data11 = data.path;
                        const _errs34 = errors;
                        const _errs36 = errors;
                        let valid10 = false;
                        let passing1 = null;
                        const _errs37 = errors;
                        if (errors === _errs37) {
                          if (
                            data11 &&
                            typeof data11 == 'object' &&
                            !Array.isArray(data11)
                          ) {
                            let missing3;
                            if (
                              data11.Unix === undefined &&
                              (missing3 = 'Unix')
                            ) {
                              const err17 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/0/required',
                                keyword: 'required',
                                params: { missingProperty: missing3 },
                                message:
                                  "must have required property '" +
                                  missing3 +
                                  "'",
                              };
                              if (vErrors === null) {
                                vErrors = [err17];
                              } else {
                                vErrors.push(err17);
                              }
                              errors++;
                            } else {
                              const _errs39 = errors;
                              for (const key3 in data11) {
                                if (!(key3 === 'Unix')) {
                                  const err18 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                    keyword: 'additionalProperties',
                                    params: { additionalProperty: key3 },
                                    message:
                                      'must NOT have additional properties',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err18];
                                  } else {
                                    vErrors.push(err18);
                                  }
                                  errors++;
                                  break;
                                }
                              }
                              if (_errs39 === errors) {
                                if (data11.Unix !== undefined) {
                                  let data12 = data11.Unix;
                                  const _errs40 = errors;
                                  if (errors === _errs40) {
                                    if (Array.isArray(data12)) {
                                      var valid12 = true;
                                      const len3 = data12.length;
                                      for (let i3 = 0; i3 < len3; i3++) {
                                        let data13 = data12[i3];
                                        const _errs42 = errors;
                                        if (!(
                                          typeof data13 == 'number' &&
                                          !(data13 % 1) &&
                                          !isNaN(data13)
                                        )) {
                                          const err19 = {
                                            instancePath:
                                              instancePath + '/path/Unix/' + i3,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err19];
                                          } else {
                                            vErrors.push(err19);
                                          }
                                          errors++;
                                        }
                                        if (errors === _errs42) {
                                          if (typeof data13 == 'number') {
                                            if (data13 > 255 || isNaN(data13)) {
                                              const err20 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Unix/' +
                                                  i3,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                                keyword: 'maximum',
                                                params: {
                                                  comparison: '<=',
                                                  limit: 255,
                                                },
                                                message: 'must be <= 255',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err20];
                                              } else {
                                                vErrors.push(err20);
                                              }
                                              errors++;
                                            } else {
                                              if (data13 < 0 || isNaN(data13)) {
                                                const err21 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Unix/' +
                                                    i3,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err21];
                                                } else {
                                                  vErrors.push(err21);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                        var valid12 = _errs42 === errors;
                                        if (!valid12) {
                                          break;
                                        }
                                      }
                                    } else {
                                      const err22 = {
                                        instancePath:
                                          instancePath + '/path/Unix',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                        keyword: 'type',
                                        params: { type: 'array' },
                                        message: 'must be array',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err22];
                                      } else {
                                        vErrors.push(err22);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            const err23 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
                            };
                            if (vErrors === null) {
                              vErrors = [err23];
                            } else {
                              vErrors.push(err23);
                            }
                            errors++;
                          }
                        }
                        var _valid2 = _errs37 === errors;
                        if (_valid2) {
                          valid10 = true;
                          passing1 = 0;
                        }
                        const _errs44 = errors;
                        if (errors === _errs44) {
                          if (
                            data11 &&
                            typeof data11 == 'object' &&
                            !Array.isArray(data11)
                          ) {
                            let missing4;
                            if (
                              data11.Windows === undefined &&
                              (missing4 = 'Windows')
                            ) {
                              const err24 = {
                                instancePath: instancePath + '/path',
                                schemaPath:
                                  '#/definitions/BrowsePath/oneOf/1/required',
                                keyword: 'required',
                                params: { missingProperty: missing4 },
                                message:
                                  "must have required property '" +
                                  missing4 +
                                  "'",
                              };
                              if (vErrors === null) {
                                vErrors = [err24];
                              } else {
                                vErrors.push(err24);
                              }
                              errors++;
                            } else {
                              const _errs46 = errors;
                              for (const key4 in data11) {
                                if (!(key4 === 'Windows')) {
                                  const err25 = {
                                    instancePath: instancePath + '/path',
                                    schemaPath:
                                      '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                    keyword: 'additionalProperties',
                                    params: { additionalProperty: key4 },
                                    message:
                                      'must NOT have additional properties',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err25];
                                  } else {
                                    vErrors.push(err25);
                                  }
                                  errors++;
                                  break;
                                }
                              }
                              if (_errs46 === errors) {
                                if (data11.Windows !== undefined) {
                                  let data14 = data11.Windows;
                                  const _errs47 = errors;
                                  if (errors === _errs47) {
                                    if (Array.isArray(data14)) {
                                      var valid14 = true;
                                      const len4 = data14.length;
                                      for (let i4 = 0; i4 < len4; i4++) {
                                        let data15 = data14[i4];
                                        const _errs49 = errors;
                                        if (!(
                                          typeof data15 == 'number' &&
                                          !(data15 % 1) &&
                                          !isNaN(data15)
                                        )) {
                                          const err26 = {
                                            instancePath:
                                              instancePath +
                                              '/path/Windows/' +
                                              i4,
                                            schemaPath:
                                              '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err26];
                                          } else {
                                            vErrors.push(err26);
                                          }
                                          errors++;
                                        }
                                        if (errors === _errs49) {
                                          if (typeof data15 == 'number') {
                                            if (
                                              data15 > 65535 ||
                                              isNaN(data15)
                                            ) {
                                              const err27 = {
                                                instancePath:
                                                  instancePath +
                                                  '/path/Windows/' +
                                                  i4,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                                keyword: 'maximum',
                                                params: {
                                                  comparison: '<=',
                                                  limit: 65535,
                                                },
                                                message: 'must be <= 65535',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err27];
                                              } else {
                                                vErrors.push(err27);
                                              }
                                              errors++;
                                            } else {
                                              if (data15 < 0 || isNaN(data15)) {
                                                const err28 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/path/Windows/' +
                                                    i4,
                                                  schemaPath:
                                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err28];
                                                } else {
                                                  vErrors.push(err28);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                        }
                                        var valid14 = _errs49 === errors;
                                        if (!valid14) {
                                          break;
                                        }
                                      }
                                    } else {
                                      const err29 = {
                                        instancePath:
                                          instancePath + '/path/Windows',
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                        keyword: 'type',
                                        params: { type: 'array' },
                                        message: 'must be array',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err29];
                                      } else {
                                        vErrors.push(err29);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            const err30 = {
                              instancePath: instancePath + '/path',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
                            };
                            if (vErrors === null) {
                              vErrors = [err30];
                            } else {
                              vErrors.push(err30);
                            }
                            errors++;
                          }
                        }
                        var _valid2 = _errs44 === errors;
                        if (_valid2 && valid10) {
                          valid10 = false;
                          passing1 = [passing1, 1];
                        } else {
                          if (_valid2) {
                            valid10 = true;
                            passing1 = 1;
                          }
                        }
                        if (!valid10) {
                          const err31 = {
                            instancePath: instancePath + '/path',
                            schemaPath: '#/definitions/BrowsePath/oneOf',
                            keyword: 'oneOf',
                            params: { passingSchemas: passing1 },
                            message: 'must match exactly one schema in oneOf',
                          };
                          if (vErrors === null) {
                            vErrors = [err31];
                          } else {
                            vErrors.push(err31);
                          }
                          errors++;
                          validate35.errors = vErrors;
                          return false;
                        } else {
                          errors = _errs36;
                          if (vErrors !== null) {
                            if (_errs36) {
                              vErrors.length = _errs36;
                            } else {
                              vErrors = null;
                            }
                          }
                        }
                        var valid0 = _errs34 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.provider !== undefined) {
                          let data16 = data.provider;
                          const _errs51 = errors;
                          const _errs52 = errors;
                          let valid15 = false;
                          const _errs53 = errors;
                          const _errs54 = errors;
                          if (errors === _errs54) {
                            if (
                              data16 &&
                              typeof data16 == 'object' &&
                              !Array.isArray(data16)
                            ) {
                              let missing5;
                              if (
                                (data16.label === undefined &&
                                  (missing5 = 'label')) ||
                                (data16.read === undefined &&
                                  (missing5 = 'read')) ||
                                (data16.write === undefined &&
                                  (missing5 = 'write')) ||
                                (data16.rename === undefined &&
                                  (missing5 = 'rename')) ||
                                (data16.delete === undefined &&
                                  (missing5 = 'delete')) ||
                                (data16.trash === undefined &&
                                  (missing5 = 'trash')) ||
                                (data16.list === undefined &&
                                  (missing5 = 'list')) ||
                                (data16.watch === undefined &&
                                  (missing5 = 'watch')) ||
                                (data16.search === undefined &&
                                  (missing5 = 'search')) ||
                                (data16.preview === undefined &&
                                  (missing5 = 'preview')) ||
                                (data16.availableSpace === undefined &&
                                  (missing5 = 'availableSpace')) ||
                                (data16.offlineAccess === undefined &&
                                  (missing5 = 'offlineAccess'))
                              ) {
                                const err32 = {
                                  instancePath: instancePath + '/provider',
                                  schemaPath:
                                    '#/definitions/StorageProvider/required',
                                  keyword: 'required',
                                  params: { missingProperty: missing5 },
                                  message:
                                    "must have required property '" +
                                    missing5 +
                                    "'",
                                };
                                if (vErrors === null) {
                                  vErrors = [err32];
                                } else {
                                  vErrors.push(err32);
                                }
                                errors++;
                              } else {
                                const _errs56 = errors;
                                for (const key5 in data16) {
                                  if (!func2.call(schema52.properties, key5)) {
                                    const err33 = {
                                      instancePath: instancePath + '/provider',
                                      schemaPath:
                                        '#/definitions/StorageProvider/additionalProperties',
                                      keyword: 'additionalProperties',
                                      params: { additionalProperty: key5 },
                                      message:
                                        'must NOT have additional properties',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err33];
                                    } else {
                                      vErrors.push(err33);
                                    }
                                    errors++;
                                    break;
                                  }
                                }
                                if (_errs56 === errors) {
                                  if (data16.available !== undefined) {
                                    let data17 = data16.available;
                                    const _errs57 = errors;
                                    if (
                                      typeof data17 !== 'string' &&
                                      data17 !== null
                                    ) {
                                      const err34 = {
                                        instancePath:
                                          instancePath + '/provider/available',
                                        schemaPath:
                                          '#/definitions/StorageProvider/properties/available/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema52.properties.available
                                            .type,
                                        },
                                        message: 'must be string,null',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err34];
                                      } else {
                                        vErrors.push(err34);
                                      }
                                      errors++;
                                    }
                                    var valid17 = _errs57 === errors;
                                  } else {
                                    var valid17 = true;
                                  }
                                  if (valid17) {
                                    if (data16.availableSpace !== undefined) {
                                      const _errs59 = errors;
                                      if (
                                        typeof data16.availableSpace !==
                                        'boolean'
                                      ) {
                                        const err35 = {
                                          instancePath:
                                            instancePath +
                                            '/provider/availableSpace',
                                          schemaPath:
                                            '#/definitions/StorageProvider/properties/availableSpace/type',
                                          keyword: 'type',
                                          params: { type: 'boolean' },
                                          message: 'must be boolean',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err35];
                                        } else {
                                          vErrors.push(err35);
                                        }
                                        errors++;
                                      }
                                      var valid17 = _errs59 === errors;
                                    } else {
                                      var valid17 = true;
                                    }
                                    if (valid17) {
                                      if (data16.delete !== undefined) {
                                        const _errs61 = errors;
                                        if (
                                          typeof data16.delete !== 'boolean'
                                        ) {
                                          const err36 = {
                                            instancePath:
                                              instancePath + '/provider/delete',
                                            schemaPath:
                                              '#/definitions/StorageProvider/properties/delete/type',
                                            keyword: 'type',
                                            params: { type: 'boolean' },
                                            message: 'must be boolean',
                                          };
                                          if (vErrors === null) {
                                            vErrors = [err36];
                                          } else {
                                            vErrors.push(err36);
                                          }
                                          errors++;
                                        }
                                        var valid17 = _errs61 === errors;
                                      } else {
                                        var valid17 = true;
                                      }
                                      if (valid17) {
                                        if (data16.label !== undefined) {
                                          const _errs63 = errors;
                                          if (
                                            typeof data16.label !== 'string'
                                          ) {
                                            const err37 = {
                                              instancePath:
                                                instancePath +
                                                '/provider/label',
                                              schemaPath:
                                                '#/definitions/StorageProvider/properties/label/type',
                                              keyword: 'type',
                                              params: { type: 'string' },
                                              message: 'must be string',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err37];
                                            } else {
                                              vErrors.push(err37);
                                            }
                                            errors++;
                                          }
                                          var valid17 = _errs63 === errors;
                                        } else {
                                          var valid17 = true;
                                        }
                                        if (valid17) {
                                          if (data16.list !== undefined) {
                                            const _errs65 = errors;
                                            if (
                                              typeof data16.list !== 'boolean'
                                            ) {
                                              const err38 = {
                                                instancePath:
                                                  instancePath +
                                                  '/provider/list',
                                                schemaPath:
                                                  '#/definitions/StorageProvider/properties/list/type',
                                                keyword: 'type',
                                                params: { type: 'boolean' },
                                                message: 'must be boolean',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err38];
                                              } else {
                                                vErrors.push(err38);
                                              }
                                              errors++;
                                            }
                                            var valid17 = _errs65 === errors;
                                          } else {
                                            var valid17 = true;
                                          }
                                          if (valid17) {
                                            if (
                                              data16.offlineAccess !== undefined
                                            ) {
                                              const _errs67 = errors;
                                              if (
                                                typeof data16.offlineAccess !==
                                                'boolean'
                                              ) {
                                                const err39 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/provider/offlineAccess',
                                                  schemaPath:
                                                    '#/definitions/StorageProvider/properties/offlineAccess/type',
                                                  keyword: 'type',
                                                  params: { type: 'boolean' },
                                                  message: 'must be boolean',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err39];
                                                } else {
                                                  vErrors.push(err39);
                                                }
                                                errors++;
                                              }
                                              var valid17 = _errs67 === errors;
                                            } else {
                                              var valid17 = true;
                                            }
                                            if (valid17) {
                                              if (
                                                data16.preview !== undefined
                                              ) {
                                                const _errs69 = errors;
                                                if (
                                                  typeof data16.preview !==
                                                  'boolean'
                                                ) {
                                                  const err40 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/provider/preview',
                                                    schemaPath:
                                                      '#/definitions/StorageProvider/properties/preview/type',
                                                    keyword: 'type',
                                                    params: { type: 'boolean' },
                                                    message: 'must be boolean',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err40];
                                                  } else {
                                                    vErrors.push(err40);
                                                  }
                                                  errors++;
                                                }
                                                var valid17 =
                                                  _errs69 === errors;
                                              } else {
                                                var valid17 = true;
                                              }
                                              if (valid17) {
                                                if (data16.read !== undefined) {
                                                  const _errs71 = errors;
                                                  if (
                                                    typeof data16.read !==
                                                    'boolean'
                                                  ) {
                                                    const err41 = {
                                                      instancePath:
                                                        instancePath +
                                                        '/provider/read',
                                                      schemaPath:
                                                        '#/definitions/StorageProvider/properties/read/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: 'boolean',
                                                      },
                                                      message:
                                                        'must be boolean',
                                                    };
                                                    if (vErrors === null) {
                                                      vErrors = [err41];
                                                    } else {
                                                      vErrors.push(err41);
                                                    }
                                                    errors++;
                                                  }
                                                  var valid17 =
                                                    _errs71 === errors;
                                                } else {
                                                  var valid17 = true;
                                                }
                                                if (valid17) {
                                                  if (
                                                    data16.rename !== undefined
                                                  ) {
                                                    const _errs73 = errors;
                                                    if (
                                                      typeof data16.rename !==
                                                      'boolean'
                                                    ) {
                                                      const err42 = {
                                                        instancePath:
                                                          instancePath +
                                                          '/provider/rename',
                                                        schemaPath:
                                                          '#/definitions/StorageProvider/properties/rename/type',
                                                        keyword: 'type',
                                                        params: {
                                                          type: 'boolean',
                                                        },
                                                        message:
                                                          'must be boolean',
                                                      };
                                                      if (vErrors === null) {
                                                        vErrors = [err42];
                                                      } else {
                                                        vErrors.push(err42);
                                                      }
                                                      errors++;
                                                    }
                                                    var valid17 =
                                                      _errs73 === errors;
                                                  } else {
                                                    var valid17 = true;
                                                  }
                                                  if (valid17) {
                                                    if (
                                                      data16.search !==
                                                      undefined
                                                    ) {
                                                      const _errs75 = errors;
                                                      if (
                                                        typeof data16.search !==
                                                        'boolean'
                                                      ) {
                                                        const err43 = {
                                                          instancePath:
                                                            instancePath +
                                                            '/provider/search',
                                                          schemaPath:
                                                            '#/definitions/StorageProvider/properties/search/type',
                                                          keyword: 'type',
                                                          params: {
                                                            type: 'boolean',
                                                          },
                                                          message:
                                                            'must be boolean',
                                                        };
                                                        if (vErrors === null) {
                                                          vErrors = [err43];
                                                        } else {
                                                          vErrors.push(err43);
                                                        }
                                                        errors++;
                                                      }
                                                      var valid17 =
                                                        _errs75 === errors;
                                                    } else {
                                                      var valid17 = true;
                                                    }
                                                    if (valid17) {
                                                      if (
                                                        data16.trash !==
                                                        undefined
                                                      ) {
                                                        const _errs77 = errors;
                                                        if (
                                                          typeof data16.trash !==
                                                          'boolean'
                                                        ) {
                                                          const err44 = {
                                                            instancePath:
                                                              instancePath +
                                                              '/provider/trash',
                                                            schemaPath:
                                                              '#/definitions/StorageProvider/properties/trash/type',
                                                            keyword: 'type',
                                                            params: {
                                                              type: 'boolean',
                                                            },
                                                            message:
                                                              'must be boolean',
                                                          };
                                                          if (
                                                            vErrors === null
                                                          ) {
                                                            vErrors = [err44];
                                                          } else {
                                                            vErrors.push(err44);
                                                          }
                                                          errors++;
                                                        }
                                                        var valid17 =
                                                          _errs77 === errors;
                                                      } else {
                                                        var valid17 = true;
                                                      }
                                                      if (valid17) {
                                                        if (
                                                          data16.watch !==
                                                          undefined
                                                        ) {
                                                          const _errs79 =
                                                            errors;
                                                          if (
                                                            typeof data16.watch !==
                                                            'boolean'
                                                          ) {
                                                            const err45 = {
                                                              instancePath:
                                                                instancePath +
                                                                '/provider/watch',
                                                              schemaPath:
                                                                '#/definitions/StorageProvider/properties/watch/type',
                                                              keyword: 'type',
                                                              params: {
                                                                type: 'boolean',
                                                              },
                                                              message:
                                                                'must be boolean',
                                                            };
                                                            if (
                                                              vErrors === null
                                                            ) {
                                                              vErrors = [err45];
                                                            } else {
                                                              vErrors.push(
                                                                err45,
                                                              );
                                                            }
                                                            errors++;
                                                          }
                                                          var valid17 =
                                                            _errs79 === errors;
                                                        } else {
                                                          var valid17 = true;
                                                        }
                                                        if (valid17) {
                                                          if (
                                                            data16.write !==
                                                            undefined
                                                          ) {
                                                            const _errs81 =
                                                              errors;
                                                            if (
                                                              typeof data16.write !==
                                                              'boolean'
                                                            ) {
                                                              const err46 = {
                                                                instancePath:
                                                                  instancePath +
                                                                  '/provider/write',
                                                                schemaPath:
                                                                  '#/definitions/StorageProvider/properties/write/type',
                                                                keyword: 'type',
                                                                params: {
                                                                  type: 'boolean',
                                                                },
                                                                message:
                                                                  'must be boolean',
                                                              };
                                                              if (
                                                                vErrors === null
                                                              ) {
                                                                vErrors = [
                                                                  err46,
                                                                ];
                                                              } else {
                                                                vErrors.push(
                                                                  err46,
                                                                );
                                                              }
                                                              errors++;
                                                            }
                                                            var valid17 =
                                                              _errs81 ===
                                                              errors;
                                                          } else {
                                                            var valid17 = true;
                                                          }
                                                        }
                                                      }
                                                    }
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            } else {
                              const err47 = {
                                instancePath: instancePath + '/provider',
                                schemaPath:
                                  '#/definitions/StorageProvider/type',
                                keyword: 'type',
                                params: { type: 'object' },
                                message: 'must be object',
                              };
                              if (vErrors === null) {
                                vErrors = [err47];
                              } else {
                                vErrors.push(err47);
                              }
                              errors++;
                            }
                          }
                          var _valid3 = _errs53 === errors;
                          valid15 = valid15 || _valid3;
                          if (!valid15) {
                            const _errs83 = errors;
                            if (data16 !== null) {
                              const err48 = {
                                instancePath: instancePath + '/provider',
                                schemaPath:
                                  '#/properties/provider/anyOf/1/type',
                                keyword: 'type',
                                params: { type: 'null' },
                                message: 'must be null',
                              };
                              if (vErrors === null) {
                                vErrors = [err48];
                              } else {
                                vErrors.push(err48);
                              }
                              errors++;
                            }
                            var _valid3 = _errs83 === errors;
                            valid15 = valid15 || _valid3;
                          }
                          if (!valid15) {
                            const err49 = {
                              instancePath: instancePath + '/provider',
                              schemaPath: '#/properties/provider/anyOf',
                              keyword: 'anyOf',
                              params: {},
                              message: 'must match a schema in anyOf',
                            };
                            if (vErrors === null) {
                              vErrors = [err49];
                            } else {
                              vErrors.push(err49);
                            }
                            errors++;
                            validate35.errors = vErrors;
                            return false;
                          } else {
                            errors = _errs52;
                            if (vErrors !== null) {
                              if (_errs52) {
                                vErrors.length = _errs52;
                              } else {
                                vErrors = null;
                              }
                            }
                          }
                          var valid0 = _errs51 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.snapshot !== undefined) {
                            const _errs85 = errors;
                            if (typeof data.snapshot !== 'string') {
                              validate35.errors = [
                                {
                                  instancePath: instancePath + '/snapshot',
                                  schemaPath: '#/properties/snapshot/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs85 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.total !== undefined) {
                              let data31 = data.total;
                              const _errs87 = errors;
                              if (!(
                                typeof data31 == 'number' &&
                                !(data31 % 1) &&
                                !isNaN(data31)
                              )) {
                                validate35.errors = [
                                  {
                                    instancePath: instancePath + '/total',
                                    schemaPath: '#/properties/total/type',
                                    keyword: 'type',
                                    params: { type: 'integer' },
                                    message: 'must be integer',
                                  },
                                ];
                                return false;
                              }
                              if (errors === _errs87) {
                                if (typeof data31 == 'number') {
                                  if (data31 < 0 || isNaN(data31)) {
                                    validate35.errors = [
                                      {
                                        instancePath: instancePath + '/total',
                                        schemaPath:
                                          '#/properties/total/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      },
                                    ];
                                    return false;
                                  }
                                }
                              }
                              var valid0 = _errs87 === errors;
                            } else {
                              var valid0 = true;
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate35.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate35.errors = vErrors;
  return errors === 0;
}
export const validateVolumes = validate38;
const schema53 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ShellVolumes',
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    labels: { type: 'array', items: { type: 'string' } },
    managed: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/ManagedLocation' },
    },
    unavailableCount: { type: 'integer', format: 'uint', minimum: 0 },
    volumes: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/VolumeView' },
    },
  },
  additionalProperties: false,
  required: ['labels', 'complete', 'unavailableCount'],
  definitions: {
    BrowsePath: {
      description:
        'Native code units are transported losslessly; labels must never be used as identity.',
      oneOf: [
        {
          type: 'object',
          properties: {
            Unix: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint8',
                maximum: 255,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Unix'],
        },
        {
          type: 'object',
          properties: {
            Windows: {
              type: 'array',
              items: {
                type: 'integer',
                format: 'uint16',
                maximum: 65535,
                minimum: 0,
              },
            },
          },
          additionalProperties: false,
          required: ['Windows'],
        },
      ],
    },
    ManagedLocation: {
      type: 'object',
      properties: {
        label: { type: 'string' },
        path: { $ref: '#/definitions/BrowsePath' },
      },
      additionalProperties: false,
      required: ['label', 'path'],
    },
    VolumeView: {
      type: 'object',
      properties: {
        available: { type: ['string', 'null'] },
        capacityError: { type: 'boolean' },
        filesystem: { type: ['string', 'null'] },
        kind: { type: 'string' },
        label: { type: 'string' },
        mount: { $ref: '#/definitions/BrowsePath' },
        mountIdentity: {
          description:
            'Observed mount-root object identity; not a persistent physical disk UUID.',
          type: ['string', 'null'],
        },
        total: { type: ['string', 'null'] },
        used: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: ['label', 'mount', 'kind', 'capacityError'],
    },
  },
};
const schema54 = {
  type: 'object',
  properties: {
    label: { type: 'string' },
    path: { $ref: '#/definitions/BrowsePath' },
  },
  additionalProperties: false,
  required: ['label', 'path'],
};
const schema55 = {
  description:
    'Native code units are transported losslessly; labels must never be used as identity.',
  oneOf: [
    {
      type: 'object',
      properties: {
        Unix: {
          type: 'array',
          items: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
        },
      },
      additionalProperties: false,
      required: ['Unix'],
    },
    {
      type: 'object',
      properties: {
        Windows: {
          type: 'array',
          items: {
            type: 'integer',
            format: 'uint16',
            maximum: 65535,
            minimum: 0,
          },
        },
      },
      additionalProperties: false,
      required: ['Windows'],
    },
  ],
};
function validate39(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.label === undefined && (missing0 = 'label')) ||
        (data.path === undefined && (missing0 = 'path'))
      ) {
        validate39.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'label' || key0 === 'path')) {
            validate39.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.label !== undefined) {
            const _errs2 = errors;
            if (typeof data.label !== 'string') {
              validate39.errors = [
                {
                  instancePath: instancePath + '/label',
                  schemaPath: '#/properties/label/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.path !== undefined) {
              let data1 = data.path;
              const _errs4 = errors;
              const _errs6 = errors;
              let valid2 = false;
              let passing0 = null;
              const _errs7 = errors;
              if (errors === _errs7) {
                if (
                  data1 &&
                  typeof data1 == 'object' &&
                  !Array.isArray(data1)
                ) {
                  let missing1;
                  if (data1.Unix === undefined && (missing1 = 'Unix')) {
                    const err0 = {
                      instancePath: instancePath + '/path',
                      schemaPath: '#/definitions/BrowsePath/oneOf/0/required',
                      keyword: 'required',
                      params: { missingProperty: missing1 },
                      message: "must have required property '" + missing1 + "'",
                    };
                    if (vErrors === null) {
                      vErrors = [err0];
                    } else {
                      vErrors.push(err0);
                    }
                    errors++;
                  } else {
                    const _errs9 = errors;
                    for (const key1 in data1) {
                      if (!(key1 === 'Unix')) {
                        const err1 = {
                          instancePath: instancePath + '/path',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                          keyword: 'additionalProperties',
                          params: { additionalProperty: key1 },
                          message: 'must NOT have additional properties',
                        };
                        if (vErrors === null) {
                          vErrors = [err1];
                        } else {
                          vErrors.push(err1);
                        }
                        errors++;
                        break;
                      }
                    }
                    if (_errs9 === errors) {
                      if (data1.Unix !== undefined) {
                        let data2 = data1.Unix;
                        const _errs10 = errors;
                        if (errors === _errs10) {
                          if (Array.isArray(data2)) {
                            var valid4 = true;
                            const len0 = data2.length;
                            for (let i0 = 0; i0 < len0; i0++) {
                              let data3 = data2[i0];
                              const _errs12 = errors;
                              if (!(
                                typeof data3 == 'number' &&
                                !(data3 % 1) &&
                                !isNaN(data3)
                              )) {
                                const err2 = {
                                  instancePath:
                                    instancePath + '/path/Unix/' + i0,
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                  keyword: 'type',
                                  params: { type: 'integer' },
                                  message: 'must be integer',
                                };
                                if (vErrors === null) {
                                  vErrors = [err2];
                                } else {
                                  vErrors.push(err2);
                                }
                                errors++;
                              }
                              if (errors === _errs12) {
                                if (typeof data3 == 'number') {
                                  if (data3 > 255 || isNaN(data3)) {
                                    const err3 = {
                                      instancePath:
                                        instancePath + '/path/Unix/' + i0,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                      keyword: 'maximum',
                                      params: { comparison: '<=', limit: 255 },
                                      message: 'must be <= 255',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err3];
                                    } else {
                                      vErrors.push(err3);
                                    }
                                    errors++;
                                  } else {
                                    if (data3 < 0 || isNaN(data3)) {
                                      const err4 = {
                                        instancePath:
                                          instancePath + '/path/Unix/' + i0,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err4];
                                      } else {
                                        vErrors.push(err4);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                              var valid4 = _errs12 === errors;
                              if (!valid4) {
                                break;
                              }
                            }
                          } else {
                            const err5 = {
                              instancePath: instancePath + '/path/Unix',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                              keyword: 'type',
                              params: { type: 'array' },
                              message: 'must be array',
                            };
                            if (vErrors === null) {
                              vErrors = [err5];
                            } else {
                              vErrors.push(err5);
                            }
                            errors++;
                          }
                        }
                      }
                    }
                  }
                } else {
                  const err6 = {
                    instancePath: instancePath + '/path',
                    schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                    keyword: 'type',
                    params: { type: 'object' },
                    message: 'must be object',
                  };
                  if (vErrors === null) {
                    vErrors = [err6];
                  } else {
                    vErrors.push(err6);
                  }
                  errors++;
                }
              }
              var _valid0 = _errs7 === errors;
              if (_valid0) {
                valid2 = true;
                passing0 = 0;
              }
              const _errs14 = errors;
              if (errors === _errs14) {
                if (
                  data1 &&
                  typeof data1 == 'object' &&
                  !Array.isArray(data1)
                ) {
                  let missing2;
                  if (data1.Windows === undefined && (missing2 = 'Windows')) {
                    const err7 = {
                      instancePath: instancePath + '/path',
                      schemaPath: '#/definitions/BrowsePath/oneOf/1/required',
                      keyword: 'required',
                      params: { missingProperty: missing2 },
                      message: "must have required property '" + missing2 + "'",
                    };
                    if (vErrors === null) {
                      vErrors = [err7];
                    } else {
                      vErrors.push(err7);
                    }
                    errors++;
                  } else {
                    const _errs16 = errors;
                    for (const key2 in data1) {
                      if (!(key2 === 'Windows')) {
                        const err8 = {
                          instancePath: instancePath + '/path',
                          schemaPath:
                            '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                          keyword: 'additionalProperties',
                          params: { additionalProperty: key2 },
                          message: 'must NOT have additional properties',
                        };
                        if (vErrors === null) {
                          vErrors = [err8];
                        } else {
                          vErrors.push(err8);
                        }
                        errors++;
                        break;
                      }
                    }
                    if (_errs16 === errors) {
                      if (data1.Windows !== undefined) {
                        let data4 = data1.Windows;
                        const _errs17 = errors;
                        if (errors === _errs17) {
                          if (Array.isArray(data4)) {
                            var valid6 = true;
                            const len1 = data4.length;
                            for (let i1 = 0; i1 < len1; i1++) {
                              let data5 = data4[i1];
                              const _errs19 = errors;
                              if (!(
                                typeof data5 == 'number' &&
                                !(data5 % 1) &&
                                !isNaN(data5)
                              )) {
                                const err9 = {
                                  instancePath:
                                    instancePath + '/path/Windows/' + i1,
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                  keyword: 'type',
                                  params: { type: 'integer' },
                                  message: 'must be integer',
                                };
                                if (vErrors === null) {
                                  vErrors = [err9];
                                } else {
                                  vErrors.push(err9);
                                }
                                errors++;
                              }
                              if (errors === _errs19) {
                                if (typeof data5 == 'number') {
                                  if (data5 > 65535 || isNaN(data5)) {
                                    const err10 = {
                                      instancePath:
                                        instancePath + '/path/Windows/' + i1,
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                      keyword: 'maximum',
                                      params: {
                                        comparison: '<=',
                                        limit: 65535,
                                      },
                                      message: 'must be <= 65535',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err10];
                                    } else {
                                      vErrors.push(err10);
                                    }
                                    errors++;
                                  } else {
                                    if (data5 < 0 || isNaN(data5)) {
                                      const err11 = {
                                        instancePath:
                                          instancePath + '/path/Windows/' + i1,
                                        schemaPath:
                                          '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err11];
                                      } else {
                                        vErrors.push(err11);
                                      }
                                      errors++;
                                    }
                                  }
                                }
                              }
                              var valid6 = _errs19 === errors;
                              if (!valid6) {
                                break;
                              }
                            }
                          } else {
                            const err12 = {
                              instancePath: instancePath + '/path/Windows',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                              keyword: 'type',
                              params: { type: 'array' },
                              message: 'must be array',
                            };
                            if (vErrors === null) {
                              vErrors = [err12];
                            } else {
                              vErrors.push(err12);
                            }
                            errors++;
                          }
                        }
                      }
                    }
                  }
                } else {
                  const err13 = {
                    instancePath: instancePath + '/path',
                    schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                    keyword: 'type',
                    params: { type: 'object' },
                    message: 'must be object',
                  };
                  if (vErrors === null) {
                    vErrors = [err13];
                  } else {
                    vErrors.push(err13);
                  }
                  errors++;
                }
              }
              var _valid0 = _errs14 === errors;
              if (_valid0 && valid2) {
                valid2 = false;
                passing0 = [passing0, 1];
              } else {
                if (_valid0) {
                  valid2 = true;
                  passing0 = 1;
                }
              }
              if (!valid2) {
                const err14 = {
                  instancePath: instancePath + '/path',
                  schemaPath: '#/definitions/BrowsePath/oneOf',
                  keyword: 'oneOf',
                  params: { passingSchemas: passing0 },
                  message: 'must match exactly one schema in oneOf',
                };
                if (vErrors === null) {
                  vErrors = [err14];
                } else {
                  vErrors.push(err14);
                }
                errors++;
                validate39.errors = vErrors;
                return false;
              } else {
                errors = _errs6;
                if (vErrors !== null) {
                  if (_errs6) {
                    vErrors.length = _errs6;
                  } else {
                    vErrors = null;
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate39.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate39.errors = vErrors;
  return errors === 0;
}
const schema56 = {
  type: 'object',
  properties: {
    available: { type: ['string', 'null'] },
    capacityError: { type: 'boolean' },
    filesystem: { type: ['string', 'null'] },
    kind: { type: 'string' },
    label: { type: 'string' },
    mount: { $ref: '#/definitions/BrowsePath' },
    mountIdentity: {
      description:
        'Observed mount-root object identity; not a persistent physical disk UUID.',
      type: ['string', 'null'],
    },
    total: { type: ['string', 'null'] },
    used: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: ['label', 'mount', 'kind', 'capacityError'],
};
function validate41(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.label === undefined && (missing0 = 'label')) ||
        (data.mount === undefined && (missing0 = 'mount')) ||
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.capacityError === undefined && (missing0 = 'capacityError'))
      ) {
        validate41.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema56.properties, key0)) {
            validate41.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.available !== undefined) {
            let data0 = data.available;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate41.errors = [
                {
                  instancePath: instancePath + '/available',
                  schemaPath: '#/properties/available/type',
                  keyword: 'type',
                  params: { type: schema56.properties.available.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.capacityError !== undefined) {
              const _errs4 = errors;
              if (typeof data.capacityError !== 'boolean') {
                validate41.errors = [
                  {
                    instancePath: instancePath + '/capacityError',
                    schemaPath: '#/properties/capacityError/type',
                    keyword: 'type',
                    params: { type: 'boolean' },
                    message: 'must be boolean',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.filesystem !== undefined) {
                let data2 = data.filesystem;
                const _errs6 = errors;
                if (typeof data2 !== 'string' && data2 !== null) {
                  validate41.errors = [
                    {
                      instancePath: instancePath + '/filesystem',
                      schemaPath: '#/properties/filesystem/type',
                      keyword: 'type',
                      params: { type: schema56.properties.filesystem.type },
                      message: 'must be string,null',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.kind !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.kind !== 'string') {
                    validate41.errors = [
                      {
                        instancePath: instancePath + '/kind',
                        schemaPath: '#/properties/kind/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.label !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.label !== 'string') {
                      validate41.errors = [
                        {
                          instancePath: instancePath + '/label',
                          schemaPath: '#/properties/label/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.mount !== undefined) {
                      let data5 = data.mount;
                      const _errs12 = errors;
                      const _errs14 = errors;
                      let valid2 = false;
                      let passing0 = null;
                      const _errs15 = errors;
                      if (errors === _errs15) {
                        if (
                          data5 &&
                          typeof data5 == 'object' &&
                          !Array.isArray(data5)
                        ) {
                          let missing1;
                          if (data5.Unix === undefined && (missing1 = 'Unix')) {
                            const err0 = {
                              instancePath: instancePath + '/mount',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/0/required',
                              keyword: 'required',
                              params: { missingProperty: missing1 },
                              message:
                                "must have required property '" +
                                missing1 +
                                "'",
                            };
                            if (vErrors === null) {
                              vErrors = [err0];
                            } else {
                              vErrors.push(err0);
                            }
                            errors++;
                          } else {
                            const _errs17 = errors;
                            for (const key1 in data5) {
                              if (!(key1 === 'Unix')) {
                                const err1 = {
                                  instancePath: instancePath + '/mount',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/0/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key1 },
                                  message:
                                    'must NOT have additional properties',
                                };
                                if (vErrors === null) {
                                  vErrors = [err1];
                                } else {
                                  vErrors.push(err1);
                                }
                                errors++;
                                break;
                              }
                            }
                            if (_errs17 === errors) {
                              if (data5.Unix !== undefined) {
                                let data6 = data5.Unix;
                                const _errs18 = errors;
                                if (errors === _errs18) {
                                  if (Array.isArray(data6)) {
                                    var valid4 = true;
                                    const len0 = data6.length;
                                    for (let i0 = 0; i0 < len0; i0++) {
                                      let data7 = data6[i0];
                                      const _errs20 = errors;
                                      if (!(
                                        typeof data7 == 'number' &&
                                        !(data7 % 1) &&
                                        !isNaN(data7)
                                      )) {
                                        const err2 = {
                                          instancePath:
                                            instancePath + '/mount/Unix/' + i0,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err2];
                                        } else {
                                          vErrors.push(err2);
                                        }
                                        errors++;
                                      }
                                      if (errors === _errs20) {
                                        if (typeof data7 == 'number') {
                                          if (data7 > 255 || isNaN(data7)) {
                                            const err3 = {
                                              instancePath:
                                                instancePath +
                                                '/mount/Unix/' +
                                                i0,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/maximum',
                                              keyword: 'maximum',
                                              params: {
                                                comparison: '<=',
                                                limit: 255,
                                              },
                                              message: 'must be <= 255',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err3];
                                            } else {
                                              vErrors.push(err3);
                                            }
                                            errors++;
                                          } else {
                                            if (data7 < 0 || isNaN(data7)) {
                                              const err4 = {
                                                instancePath:
                                                  instancePath +
                                                  '/mount/Unix/' +
                                                  i0,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/0/properties/Unix/items/minimum',
                                                keyword: 'minimum',
                                                params: {
                                                  comparison: '>=',
                                                  limit: 0,
                                                },
                                                message: 'must be >= 0',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err4];
                                              } else {
                                                vErrors.push(err4);
                                              }
                                              errors++;
                                            }
                                          }
                                        }
                                      }
                                      var valid4 = _errs20 === errors;
                                      if (!valid4) {
                                        break;
                                      }
                                    }
                                  } else {
                                    const err5 = {
                                      instancePath:
                                        instancePath + '/mount/Unix',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/0/properties/Unix/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err5];
                                    } else {
                                      vErrors.push(err5);
                                    }
                                    errors++;
                                  }
                                }
                              }
                            }
                          }
                        } else {
                          const err6 = {
                            instancePath: instancePath + '/mount',
                            schemaPath: '#/definitions/BrowsePath/oneOf/0/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          };
                          if (vErrors === null) {
                            vErrors = [err6];
                          } else {
                            vErrors.push(err6);
                          }
                          errors++;
                        }
                      }
                      var _valid0 = _errs15 === errors;
                      if (_valid0) {
                        valid2 = true;
                        passing0 = 0;
                      }
                      const _errs22 = errors;
                      if (errors === _errs22) {
                        if (
                          data5 &&
                          typeof data5 == 'object' &&
                          !Array.isArray(data5)
                        ) {
                          let missing2;
                          if (
                            data5.Windows === undefined &&
                            (missing2 = 'Windows')
                          ) {
                            const err7 = {
                              instancePath: instancePath + '/mount',
                              schemaPath:
                                '#/definitions/BrowsePath/oneOf/1/required',
                              keyword: 'required',
                              params: { missingProperty: missing2 },
                              message:
                                "must have required property '" +
                                missing2 +
                                "'",
                            };
                            if (vErrors === null) {
                              vErrors = [err7];
                            } else {
                              vErrors.push(err7);
                            }
                            errors++;
                          } else {
                            const _errs24 = errors;
                            for (const key2 in data5) {
                              if (!(key2 === 'Windows')) {
                                const err8 = {
                                  instancePath: instancePath + '/mount',
                                  schemaPath:
                                    '#/definitions/BrowsePath/oneOf/1/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key2 },
                                  message:
                                    'must NOT have additional properties',
                                };
                                if (vErrors === null) {
                                  vErrors = [err8];
                                } else {
                                  vErrors.push(err8);
                                }
                                errors++;
                                break;
                              }
                            }
                            if (_errs24 === errors) {
                              if (data5.Windows !== undefined) {
                                let data8 = data5.Windows;
                                const _errs25 = errors;
                                if (errors === _errs25) {
                                  if (Array.isArray(data8)) {
                                    var valid6 = true;
                                    const len1 = data8.length;
                                    for (let i1 = 0; i1 < len1; i1++) {
                                      let data9 = data8[i1];
                                      const _errs27 = errors;
                                      if (!(
                                        typeof data9 == 'number' &&
                                        !(data9 % 1) &&
                                        !isNaN(data9)
                                      )) {
                                        const err9 = {
                                          instancePath:
                                            instancePath +
                                            '/mount/Windows/' +
                                            i1,
                                          schemaPath:
                                            '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err9];
                                        } else {
                                          vErrors.push(err9);
                                        }
                                        errors++;
                                      }
                                      if (errors === _errs27) {
                                        if (typeof data9 == 'number') {
                                          if (data9 > 65535 || isNaN(data9)) {
                                            const err10 = {
                                              instancePath:
                                                instancePath +
                                                '/mount/Windows/' +
                                                i1,
                                              schemaPath:
                                                '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/maximum',
                                              keyword: 'maximum',
                                              params: {
                                                comparison: '<=',
                                                limit: 65535,
                                              },
                                              message: 'must be <= 65535',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err10];
                                            } else {
                                              vErrors.push(err10);
                                            }
                                            errors++;
                                          } else {
                                            if (data9 < 0 || isNaN(data9)) {
                                              const err11 = {
                                                instancePath:
                                                  instancePath +
                                                  '/mount/Windows/' +
                                                  i1,
                                                schemaPath:
                                                  '#/definitions/BrowsePath/oneOf/1/properties/Windows/items/minimum',
                                                keyword: 'minimum',
                                                params: {
                                                  comparison: '>=',
                                                  limit: 0,
                                                },
                                                message: 'must be >= 0',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err11];
                                              } else {
                                                vErrors.push(err11);
                                              }
                                              errors++;
                                            }
                                          }
                                        }
                                      }
                                      var valid6 = _errs27 === errors;
                                      if (!valid6) {
                                        break;
                                      }
                                    }
                                  } else {
                                    const err12 = {
                                      instancePath:
                                        instancePath + '/mount/Windows',
                                      schemaPath:
                                        '#/definitions/BrowsePath/oneOf/1/properties/Windows/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err12];
                                    } else {
                                      vErrors.push(err12);
                                    }
                                    errors++;
                                  }
                                }
                              }
                            }
                          }
                        } else {
                          const err13 = {
                            instancePath: instancePath + '/mount',
                            schemaPath: '#/definitions/BrowsePath/oneOf/1/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          };
                          if (vErrors === null) {
                            vErrors = [err13];
                          } else {
                            vErrors.push(err13);
                          }
                          errors++;
                        }
                      }
                      var _valid0 = _errs22 === errors;
                      if (_valid0 && valid2) {
                        valid2 = false;
                        passing0 = [passing0, 1];
                      } else {
                        if (_valid0) {
                          valid2 = true;
                          passing0 = 1;
                        }
                      }
                      if (!valid2) {
                        const err14 = {
                          instancePath: instancePath + '/mount',
                          schemaPath: '#/definitions/BrowsePath/oneOf',
                          keyword: 'oneOf',
                          params: { passingSchemas: passing0 },
                          message: 'must match exactly one schema in oneOf',
                        };
                        if (vErrors === null) {
                          vErrors = [err14];
                        } else {
                          vErrors.push(err14);
                        }
                        errors++;
                        validate41.errors = vErrors;
                        return false;
                      } else {
                        errors = _errs14;
                        if (vErrors !== null) {
                          if (_errs14) {
                            vErrors.length = _errs14;
                          } else {
                            vErrors = null;
                          }
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.mountIdentity !== undefined) {
                        let data10 = data.mountIdentity;
                        const _errs29 = errors;
                        if (typeof data10 !== 'string' && data10 !== null) {
                          validate41.errors = [
                            {
                              instancePath: instancePath + '/mountIdentity',
                              schemaPath: '#/properties/mountIdentity/type',
                              keyword: 'type',
                              params: {
                                type: schema56.properties.mountIdentity.type,
                              },
                              message: 'must be string,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs29 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.total !== undefined) {
                          let data11 = data.total;
                          const _errs31 = errors;
                          if (typeof data11 !== 'string' && data11 !== null) {
                            validate41.errors = [
                              {
                                instancePath: instancePath + '/total',
                                schemaPath: '#/properties/total/type',
                                keyword: 'type',
                                params: {
                                  type: schema56.properties.total.type,
                                },
                                message: 'must be string,null',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs31 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.used !== undefined) {
                            let data12 = data.used;
                            const _errs33 = errors;
                            if (typeof data12 !== 'string' && data12 !== null) {
                              validate41.errors = [
                                {
                                  instancePath: instancePath + '/used',
                                  schemaPath: '#/properties/used/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema56.properties.used.type,
                                  },
                                  message: 'must be string,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs33 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate41.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate41.errors = vErrors;
  return errors === 0;
}
function validate38(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.labels === undefined && (missing0 = 'labels')) ||
        (data.complete === undefined && (missing0 = 'complete')) ||
        (data.unavailableCount === undefined && (missing0 = 'unavailableCount'))
      ) {
        validate38.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'complete' ||
            key0 === 'labels' ||
            key0 === 'managed' ||
            key0 === 'unavailableCount' ||
            key0 === 'volumes'
          )) {
            validate38.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.complete !== undefined) {
            const _errs2 = errors;
            if (typeof data.complete !== 'boolean') {
              validate38.errors = [
                {
                  instancePath: instancePath + '/complete',
                  schemaPath: '#/properties/complete/type',
                  keyword: 'type',
                  params: { type: 'boolean' },
                  message: 'must be boolean',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.labels !== undefined) {
              let data1 = data.labels;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs6 = errors;
                    if (typeof data1[i0] !== 'string') {
                      validate38.errors = [
                        {
                          instancePath: instancePath + '/labels/' + i0,
                          schemaPath: '#/properties/labels/items/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate38.errors = [
                    {
                      instancePath: instancePath + '/labels',
                      schemaPath: '#/properties/labels/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.managed !== undefined) {
                let data3 = data.managed;
                const _errs8 = errors;
                if (errors === _errs8) {
                  if (Array.isArray(data3)) {
                    var valid2 = true;
                    const len1 = data3.length;
                    for (let i1 = 0; i1 < len1; i1++) {
                      const _errs10 = errors;
                      if (
                        !validate39(data3[i1], {
                          instancePath: instancePath + '/managed/' + i1,
                          parentData: data3,
                          parentDataProperty: i1,
                          rootData,
                        })
                      ) {
                        vErrors =
                          vErrors === null
                            ? validate39.errors
                            : vErrors.concat(validate39.errors);
                        errors = vErrors.length;
                      }
                      var valid2 = _errs10 === errors;
                      if (!valid2) {
                        break;
                      }
                    }
                  } else {
                    validate38.errors = [
                      {
                        instancePath: instancePath + '/managed',
                        schemaPath: '#/properties/managed/type',
                        keyword: 'type',
                        params: { type: 'array' },
                        message: 'must be array',
                      },
                    ];
                    return false;
                  }
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.unavailableCount !== undefined) {
                  let data5 = data.unavailableCount;
                  const _errs11 = errors;
                  if (!(
                    typeof data5 == 'number' &&
                    !(data5 % 1) &&
                    !isNaN(data5)
                  )) {
                    validate38.errors = [
                      {
                        instancePath: instancePath + '/unavailableCount',
                        schemaPath: '#/properties/unavailableCount/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs11) {
                    if (typeof data5 == 'number') {
                      if (data5 < 0 || isNaN(data5)) {
                        validate38.errors = [
                          {
                            instancePath: instancePath + '/unavailableCount',
                            schemaPath: '#/properties/unavailableCount/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs11 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.volumes !== undefined) {
                    let data6 = data.volumes;
                    const _errs13 = errors;
                    if (errors === _errs13) {
                      if (Array.isArray(data6)) {
                        var valid3 = true;
                        const len2 = data6.length;
                        for (let i2 = 0; i2 < len2; i2++) {
                          const _errs15 = errors;
                          if (
                            !validate41(data6[i2], {
                              instancePath: instancePath + '/volumes/' + i2,
                              parentData: data6,
                              parentDataProperty: i2,
                              rootData,
                            })
                          ) {
                            vErrors =
                              vErrors === null
                                ? validate41.errors
                                : vErrors.concat(validate41.errors);
                            errors = vErrors.length;
                          }
                          var valid3 = _errs15 === errors;
                          if (!valid3) {
                            break;
                          }
                        }
                      } else {
                        validate38.errors = [
                          {
                            instancePath: instancePath + '/volumes',
                            schemaPath: '#/properties/volumes/type',
                            keyword: 'type',
                            params: { type: 'array' },
                            message: 'must be array',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid0 = _errs13 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate38.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate38.errors = vErrors;
  return errors === 0;
}
export const validateShell = validate43;
const schema58 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ShellState',
  type: 'object',
  properties: {
    activeTab: { type: 'integer', format: 'uint', minimum: 0 },
    height: { type: 'integer', format: 'uint32', minimum: 0 },
    maximized: { type: 'boolean' },
    previewOpen: { type: 'boolean' },
    previewWidth: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    sessionData: { type: ['string', 'null'], default: null },
    sidebarOpen: { type: 'boolean' },
    sidebarWidth: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    tabs: { type: 'array', items: { type: 'string' } },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    width: { type: 'integer', format: 'uint32', minimum: 0 },
    x: { type: ['integer', 'null'], format: 'int32' },
    y: { type: ['integer', 'null'], format: 'int32' },
  },
  additionalProperties: false,
  required: [
    'version',
    'tabs',
    'activeTab',
    'sidebarWidth',
    'previewWidth',
    'sidebarOpen',
    'previewOpen',
    'width',
    'height',
    'maximized',
  ],
};
function validate43(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.tabs === undefined && (missing0 = 'tabs')) ||
        (data.activeTab === undefined && (missing0 = 'activeTab')) ||
        (data.sidebarWidth === undefined && (missing0 = 'sidebarWidth')) ||
        (data.previewWidth === undefined && (missing0 = 'previewWidth')) ||
        (data.sidebarOpen === undefined && (missing0 = 'sidebarOpen')) ||
        (data.previewOpen === undefined && (missing0 = 'previewOpen')) ||
        (data.width === undefined && (missing0 = 'width')) ||
        (data.height === undefined && (missing0 = 'height')) ||
        (data.maximized === undefined && (missing0 = 'maximized'))
      ) {
        validate43.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema58.properties, key0)) {
            validate43.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.activeTab !== undefined) {
            let data0 = data.activeTab;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate43.errors = [
                {
                  instancePath: instancePath + '/activeTab',
                  schemaPath: '#/properties/activeTab/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 < 0 || isNaN(data0)) {
                  validate43.errors = [
                    {
                      instancePath: instancePath + '/activeTab',
                      schemaPath: '#/properties/activeTab/minimum',
                      keyword: 'minimum',
                      params: { comparison: '>=', limit: 0 },
                      message: 'must be >= 0',
                    },
                  ];
                  return false;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.height !== undefined) {
              let data1 = data.height;
              const _errs4 = errors;
              if (!(
                typeof data1 == 'number' &&
                !(data1 % 1) &&
                !isNaN(data1)
              )) {
                validate43.errors = [
                  {
                    instancePath: instancePath + '/height',
                    schemaPath: '#/properties/height/type',
                    keyword: 'type',
                    params: { type: 'integer' },
                    message: 'must be integer',
                  },
                ];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == 'number') {
                  if (data1 < 0 || isNaN(data1)) {
                    validate43.errors = [
                      {
                        instancePath: instancePath + '/height',
                        schemaPath: '#/properties/height/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.maximized !== undefined) {
                const _errs6 = errors;
                if (typeof data.maximized !== 'boolean') {
                  validate43.errors = [
                    {
                      instancePath: instancePath + '/maximized',
                      schemaPath: '#/properties/maximized/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.previewOpen !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.previewOpen !== 'boolean') {
                    validate43.errors = [
                      {
                        instancePath: instancePath + '/previewOpen',
                        schemaPath: '#/properties/previewOpen/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.previewWidth !== undefined) {
                    let data4 = data.previewWidth;
                    const _errs10 = errors;
                    if (!(
                      typeof data4 == 'number' &&
                      !(data4 % 1) &&
                      !isNaN(data4)
                    )) {
                      validate43.errors = [
                        {
                          instancePath: instancePath + '/previewWidth',
                          schemaPath: '#/properties/previewWidth/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs10) {
                      if (typeof data4 == 'number') {
                        if (data4 > 65535 || isNaN(data4)) {
                          validate43.errors = [
                            {
                              instancePath: instancePath + '/previewWidth',
                              schemaPath: '#/properties/previewWidth/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 65535 },
                              message: 'must be <= 65535',
                            },
                          ];
                          return false;
                        } else {
                          if (data4 < 0 || isNaN(data4)) {
                            validate43.errors = [
                              {
                                instancePath: instancePath + '/previewWidth',
                                schemaPath: '#/properties/previewWidth/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sessionData !== undefined) {
                      let data5 = data.sessionData;
                      const _errs12 = errors;
                      if (typeof data5 !== 'string' && data5 !== null) {
                        validate43.errors = [
                          {
                            instancePath: instancePath + '/sessionData',
                            schemaPath: '#/properties/sessionData/type',
                            keyword: 'type',
                            params: {
                              type: schema58.properties.sessionData.type,
                            },
                            message: 'must be string,null',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.sidebarOpen !== undefined) {
                        const _errs14 = errors;
                        if (typeof data.sidebarOpen !== 'boolean') {
                          validate43.errors = [
                            {
                              instancePath: instancePath + '/sidebarOpen',
                              schemaPath: '#/properties/sidebarOpen/type',
                              keyword: 'type',
                              params: { type: 'boolean' },
                              message: 'must be boolean',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.sidebarWidth !== undefined) {
                          let data7 = data.sidebarWidth;
                          const _errs16 = errors;
                          if (!(
                            typeof data7 == 'number' &&
                            !(data7 % 1) &&
                            !isNaN(data7)
                          )) {
                            validate43.errors = [
                              {
                                instancePath: instancePath + '/sidebarWidth',
                                schemaPath: '#/properties/sidebarWidth/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              },
                            ];
                            return false;
                          }
                          if (errors === _errs16) {
                            if (typeof data7 == 'number') {
                              if (data7 > 65535 || isNaN(data7)) {
                                validate43.errors = [
                                  {
                                    instancePath:
                                      instancePath + '/sidebarWidth',
                                    schemaPath:
                                      '#/properties/sidebarWidth/maximum',
                                    keyword: 'maximum',
                                    params: { comparison: '<=', limit: 65535 },
                                    message: 'must be <= 65535',
                                  },
                                ];
                                return false;
                              } else {
                                if (data7 < 0 || isNaN(data7)) {
                                  validate43.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/sidebarWidth',
                                      schemaPath:
                                        '#/properties/sidebarWidth/minimum',
                                      keyword: 'minimum',
                                      params: { comparison: '>=', limit: 0 },
                                      message: 'must be >= 0',
                                    },
                                  ];
                                  return false;
                                }
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.tabs !== undefined) {
                            let data8 = data.tabs;
                            const _errs18 = errors;
                            if (errors === _errs18) {
                              if (Array.isArray(data8)) {
                                var valid1 = true;
                                const len0 = data8.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  const _errs20 = errors;
                                  if (typeof data8[i0] !== 'string') {
                                    validate43.errors = [
                                      {
                                        instancePath:
                                          instancePath + '/tabs/' + i0,
                                        schemaPath:
                                          '#/properties/tabs/items/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid1 = _errs20 === errors;
                                  if (!valid1) {
                                    break;
                                  }
                                }
                              } else {
                                validate43.errors = [
                                  {
                                    instancePath: instancePath + '/tabs',
                                    schemaPath: '#/properties/tabs/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  },
                                ];
                                return false;
                              }
                            }
                            var valid0 = _errs18 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.version !== undefined) {
                              let data10 = data.version;
                              const _errs22 = errors;
                              if (!(
                                typeof data10 == 'number' &&
                                !(data10 % 1) &&
                                !isNaN(data10)
                              )) {
                                validate43.errors = [
                                  {
                                    instancePath: instancePath + '/version',
                                    schemaPath: '#/properties/version/type',
                                    keyword: 'type',
                                    params: { type: 'integer' },
                                    message: 'must be integer',
                                  },
                                ];
                                return false;
                              }
                              if (errors === _errs22) {
                                if (typeof data10 == 'number') {
                                  if (data10 > 255 || isNaN(data10)) {
                                    validate43.errors = [
                                      {
                                        instancePath: instancePath + '/version',
                                        schemaPath:
                                          '#/properties/version/maximum',
                                        keyword: 'maximum',
                                        params: {
                                          comparison: '<=',
                                          limit: 255,
                                        },
                                        message: 'must be <= 255',
                                      },
                                    ];
                                    return false;
                                  } else {
                                    if (data10 < 0 || isNaN(data10)) {
                                      validate43.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/version',
                                          schemaPath:
                                            '#/properties/version/minimum',
                                          keyword: 'minimum',
                                          params: {
                                            comparison: '>=',
                                            limit: 0,
                                          },
                                          message: 'must be >= 0',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                }
                              }
                              var valid0 = _errs22 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.width !== undefined) {
                                let data11 = data.width;
                                const _errs24 = errors;
                                if (!(
                                  typeof data11 == 'number' &&
                                  !(data11 % 1) &&
                                  !isNaN(data11)
                                )) {
                                  validate43.errors = [
                                    {
                                      instancePath: instancePath + '/width',
                                      schemaPath: '#/properties/width/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    },
                                  ];
                                  return false;
                                }
                                if (errors === _errs24) {
                                  if (typeof data11 == 'number') {
                                    if (data11 < 0 || isNaN(data11)) {
                                      validate43.errors = [
                                        {
                                          instancePath: instancePath + '/width',
                                          schemaPath:
                                            '#/properties/width/minimum',
                                          keyword: 'minimum',
                                          params: {
                                            comparison: '>=',
                                            limit: 0,
                                          },
                                          message: 'must be >= 0',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                }
                                var valid0 = _errs24 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.x !== undefined) {
                                  let data12 = data.x;
                                  const _errs26 = errors;
                                  if (
                                    !(
                                      typeof data12 == 'number' &&
                                      !(data12 % 1) &&
                                      !isNaN(data12)
                                    ) &&
                                    data12 !== null
                                  ) {
                                    validate43.errors = [
                                      {
                                        instancePath: instancePath + '/x',
                                        schemaPath: '#/properties/x/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema58.properties.x.type,
                                        },
                                        message: 'must be integer,null',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs26 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.y !== undefined) {
                                    let data13 = data.y;
                                    const _errs28 = errors;
                                    if (
                                      !(
                                        typeof data13 == 'number' &&
                                        !(data13 % 1) &&
                                        !isNaN(data13)
                                      ) &&
                                      data13 !== null
                                    ) {
                                      validate43.errors = [
                                        {
                                          instancePath: instancePath + '/y',
                                          schemaPath: '#/properties/y/type',
                                          keyword: 'type',
                                          params: {
                                            type: schema58.properties.y.type,
                                          },
                                          message: 'must be integer,null',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid0 = _errs28 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate43.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate43.errors = vErrors;
  return errors === 0;
}
export const validateStatus = validate44;
const schema59 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'FoundationStatus',
  type: 'object',
  properties: {
    appVersion: { type: 'string' },
    profile: { type: 'string' },
    queueCapacity: {
      type: 'integer',
      format: 'uint16',
      maximum: 65535,
      minimum: 0,
    },
    requestId: { type: 'string' },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    workerCount: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'version',
    'requestId',
    'appVersion',
    'profile',
    'queueCapacity',
    'workerCount',
  ],
};
function validate44(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.requestId === undefined && (missing0 = 'requestId')) ||
        (data.appVersion === undefined && (missing0 = 'appVersion')) ||
        (data.profile === undefined && (missing0 = 'profile')) ||
        (data.queueCapacity === undefined && (missing0 = 'queueCapacity')) ||
        (data.workerCount === undefined && (missing0 = 'workerCount'))
      ) {
        validate44.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'appVersion' ||
            key0 === 'profile' ||
            key0 === 'queueCapacity' ||
            key0 === 'requestId' ||
            key0 === 'version' ||
            key0 === 'workerCount'
          )) {
            validate44.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.appVersion !== undefined) {
            const _errs2 = errors;
            if (typeof data.appVersion !== 'string') {
              validate44.errors = [
                {
                  instancePath: instancePath + '/appVersion',
                  schemaPath: '#/properties/appVersion/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.profile !== undefined) {
              const _errs4 = errors;
              if (typeof data.profile !== 'string') {
                validate44.errors = [
                  {
                    instancePath: instancePath + '/profile',
                    schemaPath: '#/properties/profile/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.queueCapacity !== undefined) {
                let data2 = data.queueCapacity;
                const _errs6 = errors;
                if (!(
                  typeof data2 == 'number' &&
                  !(data2 % 1) &&
                  !isNaN(data2)
                )) {
                  validate44.errors = [
                    {
                      instancePath: instancePath + '/queueCapacity',
                      schemaPath: '#/properties/queueCapacity/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 > 65535 || isNaN(data2)) {
                      validate44.errors = [
                        {
                          instancePath: instancePath + '/queueCapacity',
                          schemaPath: '#/properties/queueCapacity/maximum',
                          keyword: 'maximum',
                          params: { comparison: '<=', limit: 65535 },
                          message: 'must be <= 65535',
                        },
                      ];
                      return false;
                    } else {
                      if (data2 < 0 || isNaN(data2)) {
                        validate44.errors = [
                          {
                            instancePath: instancePath + '/queueCapacity',
                            schemaPath: '#/properties/queueCapacity/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.requestId !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.requestId !== 'string') {
                    validate44.errors = [
                      {
                        instancePath: instancePath + '/requestId',
                        schemaPath: '#/properties/requestId/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.version !== undefined) {
                    let data4 = data.version;
                    const _errs10 = errors;
                    if (!(
                      typeof data4 == 'number' &&
                      !(data4 % 1) &&
                      !isNaN(data4)
                    )) {
                      validate44.errors = [
                        {
                          instancePath: instancePath + '/version',
                          schemaPath: '#/properties/version/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs10) {
                      if (typeof data4 == 'number') {
                        if (data4 > 255 || isNaN(data4)) {
                          validate44.errors = [
                            {
                              instancePath: instancePath + '/version',
                              schemaPath: '#/properties/version/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 255 },
                              message: 'must be <= 255',
                            },
                          ];
                          return false;
                        } else {
                          if (data4 < 0 || isNaN(data4)) {
                            validate44.errors = [
                              {
                                instancePath: instancePath + '/version',
                                schemaPath: '#/properties/version/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.workerCount !== undefined) {
                      let data5 = data.workerCount;
                      const _errs12 = errors;
                      if (!(
                        typeof data5 == 'number' &&
                        !(data5 % 1) &&
                        !isNaN(data5)
                      )) {
                        validate44.errors = [
                          {
                            instancePath: instancePath + '/workerCount',
                            schemaPath: '#/properties/workerCount/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs12) {
                        if (typeof data5 == 'number') {
                          if (data5 > 255 || isNaN(data5)) {
                            validate44.errors = [
                              {
                                instancePath: instancePath + '/workerCount',
                                schemaPath: '#/properties/workerCount/maximum',
                                keyword: 'maximum',
                                params: { comparison: '<=', limit: 255 },
                                message: 'must be <= 255',
                              },
                            ];
                            return false;
                          } else {
                            if (data5 < 0 || isNaN(data5)) {
                              validate44.errors = [
                                {
                                  instancePath: instancePath + '/workerCount',
                                  schemaPath:
                                    '#/properties/workerCount/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate44.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate44.errors = vErrors;
  return errors === 0;
}
export const validateError = validate45;
const schema60 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ApiError',
  type: 'object',
  properties: {
    code: { $ref: '#/definitions/ErrorCode' },
    message: { type: 'string' },
    retryable: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['code', 'message', 'retryable'],
  definitions: {
    ErrorCode: {
      type: 'string',
      enum: [
        'InvalidRequest',
        'Forbidden',
        'Busy',
        'Cancelled',
        'Internal',
        'StorageUnavailable',
        'TimedOut',
        'ReadOnly',
        'AuthenticationRequired',
        'Unsupported',
        'Syncing',
      ],
    },
  },
};
const schema61 = {
  type: 'string',
  enum: [
    'InvalidRequest',
    'Forbidden',
    'Busy',
    'Cancelled',
    'Internal',
    'StorageUnavailable',
    'TimedOut',
    'ReadOnly',
    'AuthenticationRequired',
    'Unsupported',
    'Syncing',
  ],
};
function validate45(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.code === undefined && (missing0 = 'code')) ||
        (data.message === undefined && (missing0 = 'message')) ||
        (data.retryable === undefined && (missing0 = 'retryable'))
      ) {
        validate45.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'code' ||
            key0 === 'message' ||
            key0 === 'retryable'
          )) {
            validate45.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.code !== undefined) {
            let data0 = data.code;
            const _errs2 = errors;
            if (typeof data0 !== 'string') {
              validate45.errors = [
                {
                  instancePath: instancePath + '/code',
                  schemaPath: '#/definitions/ErrorCode/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            if (!(
              data0 === 'InvalidRequest' ||
              data0 === 'Forbidden' ||
              data0 === 'Busy' ||
              data0 === 'Cancelled' ||
              data0 === 'Internal' ||
              data0 === 'StorageUnavailable' ||
              data0 === 'TimedOut' ||
              data0 === 'ReadOnly' ||
              data0 === 'AuthenticationRequired' ||
              data0 === 'Unsupported' ||
              data0 === 'Syncing'
            )) {
              validate45.errors = [
                {
                  instancePath: instancePath + '/code',
                  schemaPath: '#/definitions/ErrorCode/enum',
                  keyword: 'enum',
                  params: { allowedValues: schema61.enum },
                  message: 'must be equal to one of the allowed values',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.message !== undefined) {
              const _errs5 = errors;
              if (typeof data.message !== 'string') {
                validate45.errors = [
                  {
                    instancePath: instancePath + '/message',
                    schemaPath: '#/properties/message/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.retryable !== undefined) {
                const _errs7 = errors;
                if (typeof data.retryable !== 'boolean') {
                  validate45.errors = [
                    {
                      instancePath: instancePath + '/retryable',
                      schemaPath: '#/properties/retryable/type',
                      keyword: 'type',
                      params: { type: 'boolean' },
                      message: 'must be boolean',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs7 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate45.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate45.errors = vErrors;
  return errors === 0;
}
export const validateTaskManager = validate46;
const schema62 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'TaskManagerStatus',
  type: 'object',
  properties: {
    events: { type: 'array', items: { $ref: '#/definitions/TaskEvent' } },
    jobs: { type: 'array', items: { $ref: '#/definitions/JobView' } },
    latestSequence: { type: 'string' },
    resyncRequired: { type: 'boolean' },
    version: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
  },
  additionalProperties: false,
  required: ['version', 'latestSequence', 'resyncRequired', 'jobs', 'events'],
  definitions: {
    JobFailure: {
      type: 'string',
      enum: [
        'Cancelled',
        'Transient',
        'Permanent',
        'WorkerPanicked',
        'DependencyFailed',
      ],
    },
    JobKind: {
      type: 'string',
      enum: [
        'DirectoryScan',
        'Thumbnail',
        'Preview',
        'Metadata',
        'Copy',
        'Move',
        'Delete',
        'Hash',
        'SearchIndex',
        'DiskUsage',
        'DuplicateDetection',
        'ArchiveExtraction',
      ],
    },
    JobPriority: {
      type: 'string',
      enum: ['Background', 'Normal', 'High', 'Interactive'],
    },
    JobState: {
      type: 'string',
      enum: [
        'Queued',
        'Waiting',
        'Running',
        'Cancelling',
        'PauseRequested',
        'Paused',
        'RetryWaiting',
        'Succeeded',
        'Failed',
        'Cancelled',
      ],
    },
    JobView: {
      type: 'object',
      properties: {
        attempt: {
          type: 'integer',
          format: 'uint16',
          maximum: 65535,
          minimum: 0,
        },
        completed: { type: 'string' },
        error: {
          anyOf: [{ $ref: '#/definitions/JobFailure' }, { type: 'null' }],
        },
        id: { type: 'string' },
        kind: { $ref: '#/definitions/JobKind' },
        pauseSupported: { type: 'boolean' },
        priority: { $ref: '#/definitions/JobPriority' },
        state: { $ref: '#/definitions/JobState' },
        total: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: [
        'id',
        'kind',
        'priority',
        'state',
        'completed',
        'attempt',
        'pauseSupported',
      ],
    },
    TaskEvent: {
      type: 'object',
      properties: {
        job: { $ref: '#/definitions/JobView' },
        removed: { type: 'boolean' },
        sequence: { type: 'string' },
      },
      additionalProperties: false,
      required: ['removed', 'sequence', 'job'],
    },
  },
};
const schema63 = {
  type: 'object',
  properties: {
    job: { $ref: '#/definitions/JobView' },
    removed: { type: 'boolean' },
    sequence: { type: 'string' },
  },
  additionalProperties: false,
  required: ['removed', 'sequence', 'job'],
};
const schema64 = {
  type: 'object',
  properties: {
    attempt: { type: 'integer', format: 'uint16', maximum: 65535, minimum: 0 },
    completed: { type: 'string' },
    error: { anyOf: [{ $ref: '#/definitions/JobFailure' }, { type: 'null' }] },
    id: { type: 'string' },
    kind: { $ref: '#/definitions/JobKind' },
    pauseSupported: { type: 'boolean' },
    priority: { $ref: '#/definitions/JobPriority' },
    state: { $ref: '#/definitions/JobState' },
    total: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: [
    'id',
    'kind',
    'priority',
    'state',
    'completed',
    'attempt',
    'pauseSupported',
  ],
};
const schema65 = {
  type: 'string',
  enum: [
    'Cancelled',
    'Transient',
    'Permanent',
    'WorkerPanicked',
    'DependencyFailed',
  ],
};
const schema66 = {
  type: 'string',
  enum: [
    'DirectoryScan',
    'Thumbnail',
    'Preview',
    'Metadata',
    'Copy',
    'Move',
    'Delete',
    'Hash',
    'SearchIndex',
    'DiskUsage',
    'DuplicateDetection',
    'ArchiveExtraction',
  ],
};
const schema67 = {
  type: 'string',
  enum: ['Background', 'Normal', 'High', 'Interactive'],
};
const schema68 = {
  type: 'string',
  enum: [
    'Queued',
    'Waiting',
    'Running',
    'Cancelling',
    'PauseRequested',
    'Paused',
    'RetryWaiting',
    'Succeeded',
    'Failed',
    'Cancelled',
  ],
};
function validate48(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.priority === undefined && (missing0 = 'priority')) ||
        (data.state === undefined && (missing0 = 'state')) ||
        (data.completed === undefined && (missing0 = 'completed')) ||
        (data.attempt === undefined && (missing0 = 'attempt')) ||
        (data.pauseSupported === undefined && (missing0 = 'pauseSupported'))
      ) {
        validate48.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema64.properties, key0)) {
            validate48.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.attempt !== undefined) {
            let data0 = data.attempt;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate48.errors = [
                {
                  instancePath: instancePath + '/attempt',
                  schemaPath: '#/properties/attempt/type',
                  keyword: 'type',
                  params: { type: 'integer' },
                  message: 'must be integer',
                },
              ];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 > 65535 || isNaN(data0)) {
                  validate48.errors = [
                    {
                      instancePath: instancePath + '/attempt',
                      schemaPath: '#/properties/attempt/maximum',
                      keyword: 'maximum',
                      params: { comparison: '<=', limit: 65535 },
                      message: 'must be <= 65535',
                    },
                  ];
                  return false;
                } else {
                  if (data0 < 0 || isNaN(data0)) {
                    validate48.errors = [
                      {
                        instancePath: instancePath + '/attempt',
                        schemaPath: '#/properties/attempt/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.completed !== undefined) {
              const _errs4 = errors;
              if (typeof data.completed !== 'string') {
                validate48.errors = [
                  {
                    instancePath: instancePath + '/completed',
                    schemaPath: '#/properties/completed/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.error !== undefined) {
                let data2 = data.error;
                const _errs6 = errors;
                const _errs7 = errors;
                let valid1 = false;
                const _errs8 = errors;
                if (typeof data2 !== 'string') {
                  const err0 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/definitions/JobFailure/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  };
                  if (vErrors === null) {
                    vErrors = [err0];
                  } else {
                    vErrors.push(err0);
                  }
                  errors++;
                }
                if (!(
                  data2 === 'Cancelled' ||
                  data2 === 'Transient' ||
                  data2 === 'Permanent' ||
                  data2 === 'WorkerPanicked' ||
                  data2 === 'DependencyFailed'
                )) {
                  const err1 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/definitions/JobFailure/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema65.enum },
                    message: 'must be equal to one of the allowed values',
                  };
                  if (vErrors === null) {
                    vErrors = [err1];
                  } else {
                    vErrors.push(err1);
                  }
                  errors++;
                }
                var _valid0 = _errs8 === errors;
                valid1 = valid1 || _valid0;
                if (!valid1) {
                  const _errs11 = errors;
                  if (data2 !== null) {
                    const err2 = {
                      instancePath: instancePath + '/error',
                      schemaPath: '#/properties/error/anyOf/1/type',
                      keyword: 'type',
                      params: { type: 'null' },
                      message: 'must be null',
                    };
                    if (vErrors === null) {
                      vErrors = [err2];
                    } else {
                      vErrors.push(err2);
                    }
                    errors++;
                  }
                  var _valid0 = _errs11 === errors;
                  valid1 = valid1 || _valid0;
                }
                if (!valid1) {
                  const err3 = {
                    instancePath: instancePath + '/error',
                    schemaPath: '#/properties/error/anyOf',
                    keyword: 'anyOf',
                    params: {},
                    message: 'must match a schema in anyOf',
                  };
                  if (vErrors === null) {
                    vErrors = [err3];
                  } else {
                    vErrors.push(err3);
                  }
                  errors++;
                  validate48.errors = vErrors;
                  return false;
                } else {
                  errors = _errs7;
                  if (vErrors !== null) {
                    if (_errs7) {
                      vErrors.length = _errs7;
                    } else {
                      vErrors = null;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.id !== undefined) {
                  const _errs13 = errors;
                  if (typeof data.id !== 'string') {
                    validate48.errors = [
                      {
                        instancePath: instancePath + '/id',
                        schemaPath: '#/properties/id/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs13 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.kind !== undefined) {
                    let data4 = data.kind;
                    const _errs15 = errors;
                    if (typeof data4 !== 'string') {
                      validate48.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/definitions/JobKind/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    if (!(
                      data4 === 'DirectoryScan' ||
                      data4 === 'Thumbnail' ||
                      data4 === 'Preview' ||
                      data4 === 'Metadata' ||
                      data4 === 'Copy' ||
                      data4 === 'Move' ||
                      data4 === 'Delete' ||
                      data4 === 'Hash' ||
                      data4 === 'SearchIndex' ||
                      data4 === 'DiskUsage' ||
                      data4 === 'DuplicateDetection' ||
                      data4 === 'ArchiveExtraction'
                    )) {
                      validate48.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/definitions/JobKind/enum',
                          keyword: 'enum',
                          params: { allowedValues: schema66.enum },
                          message: 'must be equal to one of the allowed values',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs15 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.pauseSupported !== undefined) {
                      const _errs18 = errors;
                      if (typeof data.pauseSupported !== 'boolean') {
                        validate48.errors = [
                          {
                            instancePath: instancePath + '/pauseSupported',
                            schemaPath: '#/properties/pauseSupported/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs18 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.priority !== undefined) {
                        let data6 = data.priority;
                        const _errs20 = errors;
                        if (typeof data6 !== 'string') {
                          validate48.errors = [
                            {
                              instancePath: instancePath + '/priority',
                              schemaPath: '#/definitions/JobPriority/type',
                              keyword: 'type',
                              params: { type: 'string' },
                              message: 'must be string',
                            },
                          ];
                          return false;
                        }
                        if (!(
                          data6 === 'Background' ||
                          data6 === 'Normal' ||
                          data6 === 'High' ||
                          data6 === 'Interactive'
                        )) {
                          validate48.errors = [
                            {
                              instancePath: instancePath + '/priority',
                              schemaPath: '#/definitions/JobPriority/enum',
                              keyword: 'enum',
                              params: { allowedValues: schema67.enum },
                              message:
                                'must be equal to one of the allowed values',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs20 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.state !== undefined) {
                          let data7 = data.state;
                          const _errs23 = errors;
                          if (typeof data7 !== 'string') {
                            validate48.errors = [
                              {
                                instancePath: instancePath + '/state',
                                schemaPath: '#/definitions/JobState/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                          if (!(
                            data7 === 'Queued' ||
                            data7 === 'Waiting' ||
                            data7 === 'Running' ||
                            data7 === 'Cancelling' ||
                            data7 === 'PauseRequested' ||
                            data7 === 'Paused' ||
                            data7 === 'RetryWaiting' ||
                            data7 === 'Succeeded' ||
                            data7 === 'Failed' ||
                            data7 === 'Cancelled'
                          )) {
                            validate48.errors = [
                              {
                                instancePath: instancePath + '/state',
                                schemaPath: '#/definitions/JobState/enum',
                                keyword: 'enum',
                                params: { allowedValues: schema68.enum },
                                message:
                                  'must be equal to one of the allowed values',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs23 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.total !== undefined) {
                            let data8 = data.total;
                            const _errs26 = errors;
                            if (typeof data8 !== 'string' && data8 !== null) {
                              validate48.errors = [
                                {
                                  instancePath: instancePath + '/total',
                                  schemaPath: '#/properties/total/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema64.properties.total.type,
                                  },
                                  message: 'must be string,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs26 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate48.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate48.errors = vErrors;
  return errors === 0;
}
function validate47(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.removed === undefined && (missing0 = 'removed')) ||
        (data.sequence === undefined && (missing0 = 'sequence')) ||
        (data.job === undefined && (missing0 = 'job'))
      ) {
        validate47.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'job' || key0 === 'removed' || key0 === 'sequence')) {
            validate47.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.job !== undefined) {
            const _errs2 = errors;
            if (
              !validate48(data.job, {
                instancePath: instancePath + '/job',
                parentData: data,
                parentDataProperty: 'job',
                rootData,
              })
            ) {
              vErrors =
                vErrors === null
                  ? validate48.errors
                  : vErrors.concat(validate48.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.removed !== undefined) {
              const _errs3 = errors;
              if (typeof data.removed !== 'boolean') {
                validate47.errors = [
                  {
                    instancePath: instancePath + '/removed',
                    schemaPath: '#/properties/removed/type',
                    keyword: 'type',
                    params: { type: 'boolean' },
                    message: 'must be boolean',
                  },
                ];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.sequence !== undefined) {
                const _errs5 = errors;
                if (typeof data.sequence !== 'string') {
                  validate47.errors = [
                    {
                      instancePath: instancePath + '/sequence',
                      schemaPath: '#/properties/sequence/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate47.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate47.errors = vErrors;
  return errors === 0;
}
function validate46(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.version === undefined && (missing0 = 'version')) ||
        (data.latestSequence === undefined && (missing0 = 'latestSequence')) ||
        (data.resyncRequired === undefined && (missing0 = 'resyncRequired')) ||
        (data.jobs === undefined && (missing0 = 'jobs')) ||
        (data.events === undefined && (missing0 = 'events'))
      ) {
        validate46.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'events' ||
            key0 === 'jobs' ||
            key0 === 'latestSequence' ||
            key0 === 'resyncRequired' ||
            key0 === 'version'
          )) {
            validate46.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.events !== undefined) {
            let data0 = data.events;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate47(data0[i0], {
                      instancePath: instancePath + '/events/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate47.errors
                        : vErrors.concat(validate47.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate46.errors = [
                  {
                    instancePath: instancePath + '/events',
                    schemaPath: '#/properties/events/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.jobs !== undefined) {
              let data2 = data.jobs;
              const _errs5 = errors;
              if (errors === _errs5) {
                if (Array.isArray(data2)) {
                  var valid2 = true;
                  const len1 = data2.length;
                  for (let i1 = 0; i1 < len1; i1++) {
                    const _errs7 = errors;
                    if (
                      !validate48(data2[i1], {
                        instancePath: instancePath + '/jobs/' + i1,
                        parentData: data2,
                        parentDataProperty: i1,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate48.errors
                          : vErrors.concat(validate48.errors);
                      errors = vErrors.length;
                    }
                    var valid2 = _errs7 === errors;
                    if (!valid2) {
                      break;
                    }
                  }
                } else {
                  validate46.errors = [
                    {
                      instancePath: instancePath + '/jobs',
                      schemaPath: '#/properties/jobs/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.latestSequence !== undefined) {
                const _errs8 = errors;
                if (typeof data.latestSequence !== 'string') {
                  validate46.errors = [
                    {
                      instancePath: instancePath + '/latestSequence',
                      schemaPath: '#/properties/latestSequence/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.resyncRequired !== undefined) {
                  const _errs10 = errors;
                  if (typeof data.resyncRequired !== 'boolean') {
                    validate46.errors = [
                      {
                        instancePath: instancePath + '/resyncRequired',
                        schemaPath: '#/properties/resyncRequired/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs10 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.version !== undefined) {
                    let data6 = data.version;
                    const _errs12 = errors;
                    if (!(
                      typeof data6 == 'number' &&
                      !(data6 % 1) &&
                      !isNaN(data6)
                    )) {
                      validate46.errors = [
                        {
                          instancePath: instancePath + '/version',
                          schemaPath: '#/properties/version/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs12) {
                      if (typeof data6 == 'number') {
                        if (data6 > 255 || isNaN(data6)) {
                          validate46.errors = [
                            {
                              instancePath: instancePath + '/version',
                              schemaPath: '#/properties/version/maximum',
                              keyword: 'maximum',
                              params: { comparison: '<=', limit: 255 },
                              message: 'must be <= 255',
                            },
                          ];
                          return false;
                        } else {
                          if (data6 < 0 || isNaN(data6)) {
                            validate46.errors = [
                              {
                                instancePath: instancePath + '/version',
                                schemaPath: '#/properties/version/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs12 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate46.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate46.errors = vErrors;
  return errors === 0;
}
export const validatePreview = validate52;
const schema69 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'PreviewView',
  type: 'object',
  properties: {
    error: { type: ['string', 'null'] },
    extension: { type: 'string' },
    image: { anyOf: [{ $ref: '#/definitions/ImageInfo' }, { type: 'null' }] },
    kind: { type: 'string' },
    pages: { type: 'integer', format: 'uint32', minimum: 0 },
    playback: { type: 'boolean' },
    rows: {
      type: ['array', 'null'],
      items: { type: 'array', items: { type: 'string' } },
    },
    searchable: { type: 'boolean' },
    text: { type: ['string', 'null'] },
    zoom: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['kind', 'extension', 'searchable', 'zoom', 'playback', 'pages'],
  definitions: {
    ImageInfo: {
      type: 'object',
      properties: {
        fields: {
          type: 'array',
          items: {
            type: 'array',
            items: [{ type: 'string' }, { type: 'string' }, { type: 'string' }],
            maxItems: 3,
            minItems: 3,
          },
        },
        height: { type: 'integer', format: 'uint32', minimum: 0 },
        histogram: {
          type: 'array',
          items: {
            type: 'array',
            items: { type: 'integer', format: 'uint32', minimum: 0 },
          },
        },
        orientation: {
          type: 'integer',
          format: 'uint8',
          maximum: 255,
          minimum: 0,
        },
        profile: { type: 'string' },
        raw: { type: 'boolean' },
        width: { type: 'integer', format: 'uint32', minimum: 0 },
      },
      additionalProperties: false,
      required: [
        'width',
        'height',
        'orientation',
        'profile',
        'fields',
        'histogram',
        'raw',
      ],
    },
  },
};
const schema70 = {
  type: 'object',
  properties: {
    fields: {
      type: 'array',
      items: {
        type: 'array',
        items: [{ type: 'string' }, { type: 'string' }, { type: 'string' }],
        maxItems: 3,
        minItems: 3,
      },
    },
    height: { type: 'integer', format: 'uint32', minimum: 0 },
    histogram: {
      type: 'array',
      items: {
        type: 'array',
        items: { type: 'integer', format: 'uint32', minimum: 0 },
      },
    },
    orientation: { type: 'integer', format: 'uint8', maximum: 255, minimum: 0 },
    profile: { type: 'string' },
    raw: { type: 'boolean' },
    width: { type: 'integer', format: 'uint32', minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'width',
    'height',
    'orientation',
    'profile',
    'fields',
    'histogram',
    'raw',
  ],
};
function validate52(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.extension === undefined && (missing0 = 'extension')) ||
        (data.searchable === undefined && (missing0 = 'searchable')) ||
        (data.zoom === undefined && (missing0 = 'zoom')) ||
        (data.playback === undefined && (missing0 = 'playback')) ||
        (data.pages === undefined && (missing0 = 'pages'))
      ) {
        validate52.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema69.properties, key0)) {
            validate52.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.error !== undefined) {
            let data0 = data.error;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate52.errors = [
                {
                  instancePath: instancePath + '/error',
                  schemaPath: '#/properties/error/type',
                  keyword: 'type',
                  params: { type: schema69.properties.error.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.extension !== undefined) {
              const _errs4 = errors;
              if (typeof data.extension !== 'string') {
                validate52.errors = [
                  {
                    instancePath: instancePath + '/extension',
                    schemaPath: '#/properties/extension/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.image !== undefined) {
                let data2 = data.image;
                const _errs6 = errors;
                const _errs7 = errors;
                let valid1 = false;
                const _errs8 = errors;
                const _errs9 = errors;
                if (errors === _errs9) {
                  if (
                    data2 &&
                    typeof data2 == 'object' &&
                    !Array.isArray(data2)
                  ) {
                    let missing1;
                    if (
                      (data2.width === undefined && (missing1 = 'width')) ||
                      (data2.height === undefined && (missing1 = 'height')) ||
                      (data2.orientation === undefined &&
                        (missing1 = 'orientation')) ||
                      (data2.profile === undefined && (missing1 = 'profile')) ||
                      (data2.fields === undefined && (missing1 = 'fields')) ||
                      (data2.histogram === undefined &&
                        (missing1 = 'histogram')) ||
                      (data2.raw === undefined && (missing1 = 'raw'))
                    ) {
                      const err0 = {
                        instancePath: instancePath + '/image',
                        schemaPath: '#/definitions/ImageInfo/required',
                        keyword: 'required',
                        params: { missingProperty: missing1 },
                        message:
                          "must have required property '" + missing1 + "'",
                      };
                      if (vErrors === null) {
                        vErrors = [err0];
                      } else {
                        vErrors.push(err0);
                      }
                      errors++;
                    } else {
                      const _errs11 = errors;
                      for (const key1 in data2) {
                        if (!(
                          key1 === 'fields' ||
                          key1 === 'height' ||
                          key1 === 'histogram' ||
                          key1 === 'orientation' ||
                          key1 === 'profile' ||
                          key1 === 'raw' ||
                          key1 === 'width'
                        )) {
                          const err1 = {
                            instancePath: instancePath + '/image',
                            schemaPath:
                              '#/definitions/ImageInfo/additionalProperties',
                            keyword: 'additionalProperties',
                            params: { additionalProperty: key1 },
                            message: 'must NOT have additional properties',
                          };
                          if (vErrors === null) {
                            vErrors = [err1];
                          } else {
                            vErrors.push(err1);
                          }
                          errors++;
                          break;
                        }
                      }
                      if (_errs11 === errors) {
                        if (data2.fields !== undefined) {
                          let data3 = data2.fields;
                          const _errs12 = errors;
                          if (errors === _errs12) {
                            if (Array.isArray(data3)) {
                              var valid4 = true;
                              const len0 = data3.length;
                              for (let i0 = 0; i0 < len0; i0++) {
                                let data4 = data3[i0];
                                const _errs14 = errors;
                                if (errors === _errs14) {
                                  if (Array.isArray(data4)) {
                                    if (data4.length > 3) {
                                      const err2 = {
                                        instancePath:
                                          instancePath + '/image/fields/' + i0,
                                        schemaPath:
                                          '#/definitions/ImageInfo/properties/fields/items/maxItems',
                                        keyword: 'maxItems',
                                        params: { limit: 3 },
                                        message:
                                          'must NOT have more than 3 items',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err2];
                                      } else {
                                        vErrors.push(err2);
                                      }
                                      errors++;
                                    } else {
                                      if (data4.length < 3) {
                                        const err3 = {
                                          instancePath:
                                            instancePath +
                                            '/image/fields/' +
                                            i0,
                                          schemaPath:
                                            '#/definitions/ImageInfo/properties/fields/items/minItems',
                                          keyword: 'minItems',
                                          params: { limit: 3 },
                                          message:
                                            'must NOT have fewer than 3 items',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err3];
                                        } else {
                                          vErrors.push(err3);
                                        }
                                        errors++;
                                      } else {
                                        const len1 = data4.length;
                                        if (len1 > 0) {
                                          const _errs16 = errors;
                                          if (typeof data4[0] !== 'string') {
                                            const err4 = {
                                              instancePath:
                                                instancePath +
                                                '/image/fields/' +
                                                i0 +
                                                '/0',
                                              schemaPath:
                                                '#/definitions/ImageInfo/properties/fields/items/items/0/type',
                                              keyword: 'type',
                                              params: { type: 'string' },
                                              message: 'must be string',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err4];
                                            } else {
                                              vErrors.push(err4);
                                            }
                                            errors++;
                                          }
                                          var valid5 = _errs16 === errors;
                                        }
                                        if (valid5) {
                                          if (len1 > 1) {
                                            const _errs18 = errors;
                                            if (typeof data4[1] !== 'string') {
                                              const err5 = {
                                                instancePath:
                                                  instancePath +
                                                  '/image/fields/' +
                                                  i0 +
                                                  '/1',
                                                schemaPath:
                                                  '#/definitions/ImageInfo/properties/fields/items/items/1/type',
                                                keyword: 'type',
                                                params: { type: 'string' },
                                                message: 'must be string',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err5];
                                              } else {
                                                vErrors.push(err5);
                                              }
                                              errors++;
                                            }
                                            var valid5 = _errs18 === errors;
                                          }
                                          if (valid5) {
                                            if (len1 > 2) {
                                              const _errs20 = errors;
                                              if (
                                                typeof data4[2] !== 'string'
                                              ) {
                                                const err6 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/image/fields/' +
                                                    i0 +
                                                    '/2',
                                                  schemaPath:
                                                    '#/definitions/ImageInfo/properties/fields/items/items/2/type',
                                                  keyword: 'type',
                                                  params: { type: 'string' },
                                                  message: 'must be string',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err6];
                                                } else {
                                                  vErrors.push(err6);
                                                }
                                                errors++;
                                              }
                                              var valid5 = _errs20 === errors;
                                            }
                                          }
                                        }
                                      }
                                    }
                                  } else {
                                    const err7 = {
                                      instancePath:
                                        instancePath + '/image/fields/' + i0,
                                      schemaPath:
                                        '#/definitions/ImageInfo/properties/fields/items/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err7];
                                    } else {
                                      vErrors.push(err7);
                                    }
                                    errors++;
                                  }
                                }
                                var valid4 = _errs14 === errors;
                                if (!valid4) {
                                  break;
                                }
                              }
                            } else {
                              const err8 = {
                                instancePath: instancePath + '/image/fields',
                                schemaPath:
                                  '#/definitions/ImageInfo/properties/fields/type',
                                keyword: 'type',
                                params: { type: 'array' },
                                message: 'must be array',
                              };
                              if (vErrors === null) {
                                vErrors = [err8];
                              } else {
                                vErrors.push(err8);
                              }
                              errors++;
                            }
                          }
                          var valid3 = _errs12 === errors;
                        } else {
                          var valid3 = true;
                        }
                        if (valid3) {
                          if (data2.height !== undefined) {
                            let data8 = data2.height;
                            const _errs22 = errors;
                            if (!(
                              typeof data8 == 'number' &&
                              !(data8 % 1) &&
                              !isNaN(data8)
                            )) {
                              const err9 = {
                                instancePath: instancePath + '/image/height',
                                schemaPath:
                                  '#/definitions/ImageInfo/properties/height/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              };
                              if (vErrors === null) {
                                vErrors = [err9];
                              } else {
                                vErrors.push(err9);
                              }
                              errors++;
                            }
                            if (errors === _errs22) {
                              if (typeof data8 == 'number') {
                                if (data8 < 0 || isNaN(data8)) {
                                  const err10 = {
                                    instancePath:
                                      instancePath + '/image/height',
                                    schemaPath:
                                      '#/definitions/ImageInfo/properties/height/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 0 },
                                    message: 'must be >= 0',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err10];
                                  } else {
                                    vErrors.push(err10);
                                  }
                                  errors++;
                                }
                              }
                            }
                            var valid3 = _errs22 === errors;
                          } else {
                            var valid3 = true;
                          }
                          if (valid3) {
                            if (data2.histogram !== undefined) {
                              let data9 = data2.histogram;
                              const _errs24 = errors;
                              if (errors === _errs24) {
                                if (Array.isArray(data9)) {
                                  var valid6 = true;
                                  const len2 = data9.length;
                                  for (let i1 = 0; i1 < len2; i1++) {
                                    let data10 = data9[i1];
                                    const _errs26 = errors;
                                    if (errors === _errs26) {
                                      if (Array.isArray(data10)) {
                                        var valid7 = true;
                                        const len3 = data10.length;
                                        for (let i2 = 0; i2 < len3; i2++) {
                                          let data11 = data10[i2];
                                          const _errs28 = errors;
                                          if (!(
                                            typeof data11 == 'number' &&
                                            !(data11 % 1) &&
                                            !isNaN(data11)
                                          )) {
                                            const err11 = {
                                              instancePath:
                                                instancePath +
                                                '/image/histogram/' +
                                                i1 +
                                                '/' +
                                                i2,
                                              schemaPath:
                                                '#/definitions/ImageInfo/properties/histogram/items/items/type',
                                              keyword: 'type',
                                              params: { type: 'integer' },
                                              message: 'must be integer',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err11];
                                            } else {
                                              vErrors.push(err11);
                                            }
                                            errors++;
                                          }
                                          if (errors === _errs28) {
                                            if (typeof data11 == 'number') {
                                              if (data11 < 0 || isNaN(data11)) {
                                                const err12 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/image/histogram/' +
                                                    i1 +
                                                    '/' +
                                                    i2,
                                                  schemaPath:
                                                    '#/definitions/ImageInfo/properties/histogram/items/items/minimum',
                                                  keyword: 'minimum',
                                                  params: {
                                                    comparison: '>=',
                                                    limit: 0,
                                                  },
                                                  message: 'must be >= 0',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err12];
                                                } else {
                                                  vErrors.push(err12);
                                                }
                                                errors++;
                                              }
                                            }
                                          }
                                          var valid7 = _errs28 === errors;
                                          if (!valid7) {
                                            break;
                                          }
                                        }
                                      } else {
                                        const err13 = {
                                          instancePath:
                                            instancePath +
                                            '/image/histogram/' +
                                            i1,
                                          schemaPath:
                                            '#/definitions/ImageInfo/properties/histogram/items/type',
                                          keyword: 'type',
                                          params: { type: 'array' },
                                          message: 'must be array',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err13];
                                        } else {
                                          vErrors.push(err13);
                                        }
                                        errors++;
                                      }
                                    }
                                    var valid6 = _errs26 === errors;
                                    if (!valid6) {
                                      break;
                                    }
                                  }
                                } else {
                                  const err14 = {
                                    instancePath:
                                      instancePath + '/image/histogram',
                                    schemaPath:
                                      '#/definitions/ImageInfo/properties/histogram/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err14];
                                  } else {
                                    vErrors.push(err14);
                                  }
                                  errors++;
                                }
                              }
                              var valid3 = _errs24 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data2.orientation !== undefined) {
                                let data12 = data2.orientation;
                                const _errs30 = errors;
                                if (!(
                                  typeof data12 == 'number' &&
                                  !(data12 % 1) &&
                                  !isNaN(data12)
                                )) {
                                  const err15 = {
                                    instancePath:
                                      instancePath + '/image/orientation',
                                    schemaPath:
                                      '#/definitions/ImageInfo/properties/orientation/type',
                                    keyword: 'type',
                                    params: { type: 'integer' },
                                    message: 'must be integer',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err15];
                                  } else {
                                    vErrors.push(err15);
                                  }
                                  errors++;
                                }
                                if (errors === _errs30) {
                                  if (typeof data12 == 'number') {
                                    if (data12 > 255 || isNaN(data12)) {
                                      const err16 = {
                                        instancePath:
                                          instancePath + '/image/orientation',
                                        schemaPath:
                                          '#/definitions/ImageInfo/properties/orientation/maximum',
                                        keyword: 'maximum',
                                        params: {
                                          comparison: '<=',
                                          limit: 255,
                                        },
                                        message: 'must be <= 255',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err16];
                                      } else {
                                        vErrors.push(err16);
                                      }
                                      errors++;
                                    } else {
                                      if (data12 < 0 || isNaN(data12)) {
                                        const err17 = {
                                          instancePath:
                                            instancePath + '/image/orientation',
                                          schemaPath:
                                            '#/definitions/ImageInfo/properties/orientation/minimum',
                                          keyword: 'minimum',
                                          params: {
                                            comparison: '>=',
                                            limit: 0,
                                          },
                                          message: 'must be >= 0',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err17];
                                        } else {
                                          vErrors.push(err17);
                                        }
                                        errors++;
                                      }
                                    }
                                  }
                                }
                                var valid3 = _errs30 === errors;
                              } else {
                                var valid3 = true;
                              }
                              if (valid3) {
                                if (data2.profile !== undefined) {
                                  const _errs32 = errors;
                                  if (typeof data2.profile !== 'string') {
                                    const err18 = {
                                      instancePath:
                                        instancePath + '/image/profile',
                                      schemaPath:
                                        '#/definitions/ImageInfo/properties/profile/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err18];
                                    } else {
                                      vErrors.push(err18);
                                    }
                                    errors++;
                                  }
                                  var valid3 = _errs32 === errors;
                                } else {
                                  var valid3 = true;
                                }
                                if (valid3) {
                                  if (data2.raw !== undefined) {
                                    const _errs34 = errors;
                                    if (typeof data2.raw !== 'boolean') {
                                      const err19 = {
                                        instancePath:
                                          instancePath + '/image/raw',
                                        schemaPath:
                                          '#/definitions/ImageInfo/properties/raw/type',
                                        keyword: 'type',
                                        params: { type: 'boolean' },
                                        message: 'must be boolean',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err19];
                                      } else {
                                        vErrors.push(err19);
                                      }
                                      errors++;
                                    }
                                    var valid3 = _errs34 === errors;
                                  } else {
                                    var valid3 = true;
                                  }
                                  if (valid3) {
                                    if (data2.width !== undefined) {
                                      let data15 = data2.width;
                                      const _errs36 = errors;
                                      if (!(
                                        typeof data15 == 'number' &&
                                        !(data15 % 1) &&
                                        !isNaN(data15)
                                      )) {
                                        const err20 = {
                                          instancePath:
                                            instancePath + '/image/width',
                                          schemaPath:
                                            '#/definitions/ImageInfo/properties/width/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err20];
                                        } else {
                                          vErrors.push(err20);
                                        }
                                        errors++;
                                      }
                                      if (errors === _errs36) {
                                        if (typeof data15 == 'number') {
                                          if (data15 < 0 || isNaN(data15)) {
                                            const err21 = {
                                              instancePath:
                                                instancePath + '/image/width',
                                              schemaPath:
                                                '#/definitions/ImageInfo/properties/width/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err21];
                                            } else {
                                              vErrors.push(err21);
                                            }
                                            errors++;
                                          }
                                        }
                                      }
                                      var valid3 = _errs36 === errors;
                                    } else {
                                      var valid3 = true;
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  } else {
                    const err22 = {
                      instancePath: instancePath + '/image',
                      schemaPath: '#/definitions/ImageInfo/type',
                      keyword: 'type',
                      params: { type: 'object' },
                      message: 'must be object',
                    };
                    if (vErrors === null) {
                      vErrors = [err22];
                    } else {
                      vErrors.push(err22);
                    }
                    errors++;
                  }
                }
                var _valid0 = _errs8 === errors;
                valid1 = valid1 || _valid0;
                if (!valid1) {
                  const _errs38 = errors;
                  if (data2 !== null) {
                    const err23 = {
                      instancePath: instancePath + '/image',
                      schemaPath: '#/properties/image/anyOf/1/type',
                      keyword: 'type',
                      params: { type: 'null' },
                      message: 'must be null',
                    };
                    if (vErrors === null) {
                      vErrors = [err23];
                    } else {
                      vErrors.push(err23);
                    }
                    errors++;
                  }
                  var _valid0 = _errs38 === errors;
                  valid1 = valid1 || _valid0;
                }
                if (!valid1) {
                  const err24 = {
                    instancePath: instancePath + '/image',
                    schemaPath: '#/properties/image/anyOf',
                    keyword: 'anyOf',
                    params: {},
                    message: 'must match a schema in anyOf',
                  };
                  if (vErrors === null) {
                    vErrors = [err24];
                  } else {
                    vErrors.push(err24);
                  }
                  errors++;
                  validate52.errors = vErrors;
                  return false;
                } else {
                  errors = _errs7;
                  if (vErrors !== null) {
                    if (_errs7) {
                      vErrors.length = _errs7;
                    } else {
                      vErrors = null;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.kind !== undefined) {
                  const _errs40 = errors;
                  if (typeof data.kind !== 'string') {
                    validate52.errors = [
                      {
                        instancePath: instancePath + '/kind',
                        schemaPath: '#/properties/kind/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs40 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.pages !== undefined) {
                    let data17 = data.pages;
                    const _errs42 = errors;
                    if (!(
                      typeof data17 == 'number' &&
                      !(data17 % 1) &&
                      !isNaN(data17)
                    )) {
                      validate52.errors = [
                        {
                          instancePath: instancePath + '/pages',
                          schemaPath: '#/properties/pages/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs42) {
                      if (typeof data17 == 'number') {
                        if (data17 < 0 || isNaN(data17)) {
                          validate52.errors = [
                            {
                              instancePath: instancePath + '/pages',
                              schemaPath: '#/properties/pages/minimum',
                              keyword: 'minimum',
                              params: { comparison: '>=', limit: 0 },
                              message: 'must be >= 0',
                            },
                          ];
                          return false;
                        }
                      }
                    }
                    var valid0 = _errs42 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.playback !== undefined) {
                      const _errs44 = errors;
                      if (typeof data.playback !== 'boolean') {
                        validate52.errors = [
                          {
                            instancePath: instancePath + '/playback',
                            schemaPath: '#/properties/playback/type',
                            keyword: 'type',
                            params: { type: 'boolean' },
                            message: 'must be boolean',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs44 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.rows !== undefined) {
                        let data19 = data.rows;
                        const _errs46 = errors;
                        if (!Array.isArray(data19) && data19 !== null) {
                          validate52.errors = [
                            {
                              instancePath: instancePath + '/rows',
                              schemaPath: '#/properties/rows/type',
                              keyword: 'type',
                              params: { type: schema69.properties.rows.type },
                              message: 'must be array,null',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs46) {
                          if (Array.isArray(data19)) {
                            var valid8 = true;
                            const len4 = data19.length;
                            for (let i3 = 0; i3 < len4; i3++) {
                              let data20 = data19[i3];
                              const _errs48 = errors;
                              if (errors === _errs48) {
                                if (Array.isArray(data20)) {
                                  var valid9 = true;
                                  const len5 = data20.length;
                                  for (let i4 = 0; i4 < len5; i4++) {
                                    const _errs50 = errors;
                                    if (typeof data20[i4] !== 'string') {
                                      validate52.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/rows/' +
                                            i3 +
                                            '/' +
                                            i4,
                                          schemaPath:
                                            '#/properties/rows/items/items/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid9 = _errs50 === errors;
                                    if (!valid9) {
                                      break;
                                    }
                                  }
                                } else {
                                  validate52.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/rows/' + i3,
                                      schemaPath:
                                        '#/properties/rows/items/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    },
                                  ];
                                  return false;
                                }
                              }
                              var valid8 = _errs48 === errors;
                              if (!valid8) {
                                break;
                              }
                            }
                          }
                        }
                        var valid0 = _errs46 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.searchable !== undefined) {
                          const _errs52 = errors;
                          if (typeof data.searchable !== 'boolean') {
                            validate52.errors = [
                              {
                                instancePath: instancePath + '/searchable',
                                schemaPath: '#/properties/searchable/type',
                                keyword: 'type',
                                params: { type: 'boolean' },
                                message: 'must be boolean',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs52 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.text !== undefined) {
                            let data23 = data.text;
                            const _errs54 = errors;
                            if (typeof data23 !== 'string' && data23 !== null) {
                              validate52.errors = [
                                {
                                  instancePath: instancePath + '/text',
                                  schemaPath: '#/properties/text/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema69.properties.text.type,
                                  },
                                  message: 'must be string,null',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs54 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.zoom !== undefined) {
                              const _errs56 = errors;
                              if (typeof data.zoom !== 'boolean') {
                                validate52.errors = [
                                  {
                                    instancePath: instancePath + '/zoom',
                                    schemaPath: '#/properties/zoom/type',
                                    keyword: 'type',
                                    params: { type: 'boolean' },
                                    message: 'must be boolean',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs56 === errors;
                            } else {
                              var valid0 = true;
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate52.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate52.errors = vErrors;
  return errors === 0;
}
export const validateDuplicates = validate53;
const schema71 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'DuplicatePage',
  type: 'object',
  properties: {
    blockedReason: { type: ['string', 'null'] },
    distance: { type: ['integer', 'null'], format: 'uint32', minimum: 0 },
    exact: { type: 'integer', format: 'uint', minimum: 0 },
    group: { type: 'integer', format: 'uint', minimum: 0 },
    hashed: { type: 'integer', format: 'uint', minimum: 0 },
    links: { type: 'integer', format: 'uint', minimum: 0 },
    members: { type: 'integer', format: 'uint', minimum: 0 },
    name: { type: 'integer', format: 'uint', minimum: 0 },
    pair: { type: 'array', items: { $ref: '#/definitions/DuplicateItem' } },
    proposal: { type: ['string', 'null'] },
    sampled: { type: 'integer', format: 'uint', minimum: 0 },
    scan: { type: 'string' },
    similar: { type: 'integer', format: 'uint', minimum: 0 },
    skipped: { type: 'integer', format: 'uint64', minimum: 0 },
    trashed: { type: 'boolean' },
    visited: { type: 'integer', format: 'uint', minimum: 0 },
  },
  additionalProperties: false,
  required: [
    'scan',
    'visited',
    'sampled',
    'hashed',
    'skipped',
    'exact',
    'similar',
    'name',
    'links',
    'group',
    'members',
    'pair',
    'trashed',
  ],
  definitions: {
    DuplicateItem: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        dimensions: { type: ['string', 'null'] },
        excerpt: { type: ['string', 'null'] },
        index: { type: 'integer', format: 'uint', minimum: 0 },
        links: { type: ['integer', 'null'], format: 'uint64', minimum: 0 },
        modified: { type: 'integer', format: 'int64' },
        path: { type: 'string' },
        picture: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: ['index', 'path', 'bytes', 'modified'],
    },
  },
};
const schema72 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    dimensions: { type: ['string', 'null'] },
    excerpt: { type: ['string', 'null'] },
    index: { type: 'integer', format: 'uint', minimum: 0 },
    links: { type: ['integer', 'null'], format: 'uint64', minimum: 0 },
    modified: { type: 'integer', format: 'int64' },
    path: { type: 'string' },
    picture: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: ['index', 'path', 'bytes', 'modified'],
};
function validate53(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.scan === undefined && (missing0 = 'scan')) ||
        (data.visited === undefined && (missing0 = 'visited')) ||
        (data.sampled === undefined && (missing0 = 'sampled')) ||
        (data.hashed === undefined && (missing0 = 'hashed')) ||
        (data.skipped === undefined && (missing0 = 'skipped')) ||
        (data.exact === undefined && (missing0 = 'exact')) ||
        (data.similar === undefined && (missing0 = 'similar')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.links === undefined && (missing0 = 'links')) ||
        (data.group === undefined && (missing0 = 'group')) ||
        (data.members === undefined && (missing0 = 'members')) ||
        (data.pair === undefined && (missing0 = 'pair')) ||
        (data.trashed === undefined && (missing0 = 'trashed'))
      ) {
        validate53.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema71.properties, key0)) {
            validate53.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.blockedReason !== undefined) {
            let data0 = data.blockedReason;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate53.errors = [
                {
                  instancePath: instancePath + '/blockedReason',
                  schemaPath: '#/properties/blockedReason/type',
                  keyword: 'type',
                  params: { type: schema71.properties.blockedReason.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.distance !== undefined) {
              let data1 = data.distance;
              const _errs4 = errors;
              if (
                !(typeof data1 == 'number' && !(data1 % 1) && !isNaN(data1)) &&
                data1 !== null
              ) {
                validate53.errors = [
                  {
                    instancePath: instancePath + '/distance',
                    schemaPath: '#/properties/distance/type',
                    keyword: 'type',
                    params: { type: schema71.properties.distance.type },
                    message: 'must be integer,null',
                  },
                ];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == 'number') {
                  if (data1 < 0 || isNaN(data1)) {
                    validate53.errors = [
                      {
                        instancePath: instancePath + '/distance',
                        schemaPath: '#/properties/distance/minimum',
                        keyword: 'minimum',
                        params: { comparison: '>=', limit: 0 },
                        message: 'must be >= 0',
                      },
                    ];
                    return false;
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.exact !== undefined) {
                let data2 = data.exact;
                const _errs6 = errors;
                if (!(
                  typeof data2 == 'number' &&
                  !(data2 % 1) &&
                  !isNaN(data2)
                )) {
                  validate53.errors = [
                    {
                      instancePath: instancePath + '/exact',
                      schemaPath: '#/properties/exact/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 < 0 || isNaN(data2)) {
                      validate53.errors = [
                        {
                          instancePath: instancePath + '/exact',
                          schemaPath: '#/properties/exact/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.group !== undefined) {
                  let data3 = data.group;
                  const _errs8 = errors;
                  if (!(
                    typeof data3 == 'number' &&
                    !(data3 % 1) &&
                    !isNaN(data3)
                  )) {
                    validate53.errors = [
                      {
                        instancePath: instancePath + '/group',
                        schemaPath: '#/properties/group/type',
                        keyword: 'type',
                        params: { type: 'integer' },
                        message: 'must be integer',
                      },
                    ];
                    return false;
                  }
                  if (errors === _errs8) {
                    if (typeof data3 == 'number') {
                      if (data3 < 0 || isNaN(data3)) {
                        validate53.errors = [
                          {
                            instancePath: instancePath + '/group',
                            schemaPath: '#/properties/group/minimum',
                            keyword: 'minimum',
                            params: { comparison: '>=', limit: 0 },
                            message: 'must be >= 0',
                          },
                        ];
                        return false;
                      }
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.hashed !== undefined) {
                    let data4 = data.hashed;
                    const _errs10 = errors;
                    if (!(
                      typeof data4 == 'number' &&
                      !(data4 % 1) &&
                      !isNaN(data4)
                    )) {
                      validate53.errors = [
                        {
                          instancePath: instancePath + '/hashed',
                          schemaPath: '#/properties/hashed/type',
                          keyword: 'type',
                          params: { type: 'integer' },
                          message: 'must be integer',
                        },
                      ];
                      return false;
                    }
                    if (errors === _errs10) {
                      if (typeof data4 == 'number') {
                        if (data4 < 0 || isNaN(data4)) {
                          validate53.errors = [
                            {
                              instancePath: instancePath + '/hashed',
                              schemaPath: '#/properties/hashed/minimum',
                              keyword: 'minimum',
                              params: { comparison: '>=', limit: 0 },
                              message: 'must be >= 0',
                            },
                          ];
                          return false;
                        }
                      }
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.links !== undefined) {
                      let data5 = data.links;
                      const _errs12 = errors;
                      if (!(
                        typeof data5 == 'number' &&
                        !(data5 % 1) &&
                        !isNaN(data5)
                      )) {
                        validate53.errors = [
                          {
                            instancePath: instancePath + '/links',
                            schemaPath: '#/properties/links/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs12) {
                        if (typeof data5 == 'number') {
                          if (data5 < 0 || isNaN(data5)) {
                            validate53.errors = [
                              {
                                instancePath: instancePath + '/links',
                                schemaPath: '#/properties/links/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.members !== undefined) {
                        let data6 = data.members;
                        const _errs14 = errors;
                        if (!(
                          typeof data6 == 'number' &&
                          !(data6 % 1) &&
                          !isNaN(data6)
                        )) {
                          validate53.errors = [
                            {
                              instancePath: instancePath + '/members',
                              schemaPath: '#/properties/members/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs14) {
                          if (typeof data6 == 'number') {
                            if (data6 < 0 || isNaN(data6)) {
                              validate53.errors = [
                                {
                                  instancePath: instancePath + '/members',
                                  schemaPath: '#/properties/members/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.name !== undefined) {
                          let data7 = data.name;
                          const _errs16 = errors;
                          if (!(
                            typeof data7 == 'number' &&
                            !(data7 % 1) &&
                            !isNaN(data7)
                          )) {
                            validate53.errors = [
                              {
                                instancePath: instancePath + '/name',
                                schemaPath: '#/properties/name/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              },
                            ];
                            return false;
                          }
                          if (errors === _errs16) {
                            if (typeof data7 == 'number') {
                              if (data7 < 0 || isNaN(data7)) {
                                validate53.errors = [
                                  {
                                    instancePath: instancePath + '/name',
                                    schemaPath: '#/properties/name/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 0 },
                                    message: 'must be >= 0',
                                  },
                                ];
                                return false;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.pair !== undefined) {
                            let data8 = data.pair;
                            const _errs18 = errors;
                            if (errors === _errs18) {
                              if (Array.isArray(data8)) {
                                var valid1 = true;
                                const len0 = data8.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  let data9 = data8[i0];
                                  const _errs20 = errors;
                                  const _errs21 = errors;
                                  if (errors === _errs21) {
                                    if (
                                      data9 &&
                                      typeof data9 == 'object' &&
                                      !Array.isArray(data9)
                                    ) {
                                      let missing1;
                                      if (
                                        (data9.index === undefined &&
                                          (missing1 = 'index')) ||
                                        (data9.path === undefined &&
                                          (missing1 = 'path')) ||
                                        (data9.bytes === undefined &&
                                          (missing1 = 'bytes')) ||
                                        (data9.modified === undefined &&
                                          (missing1 = 'modified'))
                                      ) {
                                        validate53.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/pair/' + i0,
                                            schemaPath:
                                              '#/definitions/DuplicateItem/required',
                                            keyword: 'required',
                                            params: {
                                              missingProperty: missing1,
                                            },
                                            message:
                                              "must have required property '" +
                                              missing1 +
                                              "'",
                                          },
                                        ];
                                        return false;
                                      } else {
                                        const _errs23 = errors;
                                        for (const key1 in data9) {
                                          if (!(
                                            key1 === 'bytes' ||
                                            key1 === 'dimensions' ||
                                            key1 === 'excerpt' ||
                                            key1 === 'index' ||
                                            key1 === 'links' ||
                                            key1 === 'modified' ||
                                            key1 === 'path' ||
                                            key1 === 'picture'
                                          )) {
                                            validate53.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/pair/' + i0,
                                                schemaPath:
                                                  '#/definitions/DuplicateItem/additionalProperties',
                                                keyword: 'additionalProperties',
                                                params: {
                                                  additionalProperty: key1,
                                                },
                                                message:
                                                  'must NOT have additional properties',
                                              },
                                            ];
                                            return false;
                                            break;
                                          }
                                        }
                                        if (_errs23 === errors) {
                                          if (data9.bytes !== undefined) {
                                            const _errs24 = errors;
                                            if (
                                              typeof data9.bytes !== 'string'
                                            ) {
                                              validate53.errors = [
                                                {
                                                  instancePath:
                                                    instancePath +
                                                    '/pair/' +
                                                    i0 +
                                                    '/bytes',
                                                  schemaPath:
                                                    '#/definitions/DuplicateItem/properties/bytes/type',
                                                  keyword: 'type',
                                                  params: { type: 'string' },
                                                  message: 'must be string',
                                                },
                                              ];
                                              return false;
                                            }
                                            var valid3 = _errs24 === errors;
                                          } else {
                                            var valid3 = true;
                                          }
                                          if (valid3) {
                                            if (
                                              data9.dimensions !== undefined
                                            ) {
                                              let data11 = data9.dimensions;
                                              const _errs26 = errors;
                                              if (
                                                typeof data11 !== 'string' &&
                                                data11 !== null
                                              ) {
                                                validate53.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath +
                                                      '/pair/' +
                                                      i0 +
                                                      '/dimensions',
                                                    schemaPath:
                                                      '#/definitions/DuplicateItem/properties/dimensions/type',
                                                    keyword: 'type',
                                                    params: {
                                                      type: schema72.properties
                                                        .dimensions.type,
                                                    },
                                                    message:
                                                      'must be string,null',
                                                  },
                                                ];
                                                return false;
                                              }
                                              var valid3 = _errs26 === errors;
                                            } else {
                                              var valid3 = true;
                                            }
                                            if (valid3) {
                                              if (data9.excerpt !== undefined) {
                                                let data12 = data9.excerpt;
                                                const _errs28 = errors;
                                                if (
                                                  typeof data12 !== 'string' &&
                                                  data12 !== null
                                                ) {
                                                  validate53.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath +
                                                        '/pair/' +
                                                        i0 +
                                                        '/excerpt',
                                                      schemaPath:
                                                        '#/definitions/DuplicateItem/properties/excerpt/type',
                                                      keyword: 'type',
                                                      params: {
                                                        type: schema72
                                                          .properties.excerpt
                                                          .type,
                                                      },
                                                      message:
                                                        'must be string,null',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                                var valid3 = _errs28 === errors;
                                              } else {
                                                var valid3 = true;
                                              }
                                              if (valid3) {
                                                if (data9.index !== undefined) {
                                                  let data13 = data9.index;
                                                  const _errs30 = errors;
                                                  if (!(
                                                    typeof data13 == 'number' &&
                                                    !(data13 % 1) &&
                                                    !isNaN(data13)
                                                  )) {
                                                    validate53.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/pair/' +
                                                          i0 +
                                                          '/index',
                                                        schemaPath:
                                                          '#/definitions/DuplicateItem/properties/index/type',
                                                        keyword: 'type',
                                                        params: {
                                                          type: 'integer',
                                                        },
                                                        message:
                                                          'must be integer',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                  if (errors === _errs30) {
                                                    if (
                                                      typeof data13 == 'number'
                                                    ) {
                                                      if (
                                                        data13 < 0 ||
                                                        isNaN(data13)
                                                      ) {
                                                        validate53.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/pair/' +
                                                              i0 +
                                                              '/index',
                                                            schemaPath:
                                                              '#/definitions/DuplicateItem/properties/index/minimum',
                                                            keyword: 'minimum',
                                                            params: {
                                                              comparison: '>=',
                                                              limit: 0,
                                                            },
                                                            message:
                                                              'must be >= 0',
                                                          },
                                                        ];
                                                        return false;
                                                      }
                                                    }
                                                  }
                                                  var valid3 =
                                                    _errs30 === errors;
                                                } else {
                                                  var valid3 = true;
                                                }
                                                if (valid3) {
                                                  if (
                                                    data9.links !== undefined
                                                  ) {
                                                    let data14 = data9.links;
                                                    const _errs32 = errors;
                                                    if (
                                                      !(
                                                        typeof data14 ==
                                                          'number' &&
                                                        !(data14 % 1) &&
                                                        !isNaN(data14)
                                                      ) &&
                                                      data14 !== null
                                                    ) {
                                                      validate53.errors = [
                                                        {
                                                          instancePath:
                                                            instancePath +
                                                            '/pair/' +
                                                            i0 +
                                                            '/links',
                                                          schemaPath:
                                                            '#/definitions/DuplicateItem/properties/links/type',
                                                          keyword: 'type',
                                                          params: {
                                                            type: schema72
                                                              .properties.links
                                                              .type,
                                                          },
                                                          message:
                                                            'must be integer,null',
                                                        },
                                                      ];
                                                      return false;
                                                    }
                                                    if (errors === _errs32) {
                                                      if (
                                                        typeof data14 ==
                                                        'number'
                                                      ) {
                                                        if (
                                                          data14 < 0 ||
                                                          isNaN(data14)
                                                        ) {
                                                          validate53.errors = [
                                                            {
                                                              instancePath:
                                                                instancePath +
                                                                '/pair/' +
                                                                i0 +
                                                                '/links',
                                                              schemaPath:
                                                                '#/definitions/DuplicateItem/properties/links/minimum',
                                                              keyword:
                                                                'minimum',
                                                              params: {
                                                                comparison:
                                                                  '>=',
                                                                limit: 0,
                                                              },
                                                              message:
                                                                'must be >= 0',
                                                            },
                                                          ];
                                                          return false;
                                                        }
                                                      }
                                                    }
                                                    var valid3 =
                                                      _errs32 === errors;
                                                  } else {
                                                    var valid3 = true;
                                                  }
                                                  if (valid3) {
                                                    if (
                                                      data9.modified !==
                                                      undefined
                                                    ) {
                                                      let data15 =
                                                        data9.modified;
                                                      const _errs34 = errors;
                                                      if (!(
                                                        typeof data15 ==
                                                          'number' &&
                                                        !(data15 % 1) &&
                                                        !isNaN(data15)
                                                      )) {
                                                        validate53.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/pair/' +
                                                              i0 +
                                                              '/modified',
                                                            schemaPath:
                                                              '#/definitions/DuplicateItem/properties/modified/type',
                                                            keyword: 'type',
                                                            params: {
                                                              type: 'integer',
                                                            },
                                                            message:
                                                              'must be integer',
                                                          },
                                                        ];
                                                        return false;
                                                      }
                                                      var valid3 =
                                                        _errs34 === errors;
                                                    } else {
                                                      var valid3 = true;
                                                    }
                                                    if (valid3) {
                                                      if (
                                                        data9.path !== undefined
                                                      ) {
                                                        const _errs36 = errors;
                                                        if (
                                                          typeof data9.path !==
                                                          'string'
                                                        ) {
                                                          validate53.errors = [
                                                            {
                                                              instancePath:
                                                                instancePath +
                                                                '/pair/' +
                                                                i0 +
                                                                '/path',
                                                              schemaPath:
                                                                '#/definitions/DuplicateItem/properties/path/type',
                                                              keyword: 'type',
                                                              params: {
                                                                type: 'string',
                                                              },
                                                              message:
                                                                'must be string',
                                                            },
                                                          ];
                                                          return false;
                                                        }
                                                        var valid3 =
                                                          _errs36 === errors;
                                                      } else {
                                                        var valid3 = true;
                                                      }
                                                      if (valid3) {
                                                        if (
                                                          data9.picture !==
                                                          undefined
                                                        ) {
                                                          let data17 =
                                                            data9.picture;
                                                          const _errs38 =
                                                            errors;
                                                          if (
                                                            typeof data17 !==
                                                              'string' &&
                                                            data17 !== null
                                                          ) {
                                                            validate53.errors =
                                                              [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/pair/' +
                                                                    i0 +
                                                                    '/picture',
                                                                  schemaPath:
                                                                    '#/definitions/DuplicateItem/properties/picture/type',
                                                                  keyword:
                                                                    'type',
                                                                  params: {
                                                                    type: schema72
                                                                      .properties
                                                                      .picture
                                                                      .type,
                                                                  },
                                                                  message:
                                                                    'must be string,null',
                                                                },
                                                              ];
                                                            return false;
                                                          }
                                                          var valid3 =
                                                            _errs38 === errors;
                                                        } else {
                                                          var valid3 = true;
                                                        }
                                                      }
                                                    }
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        }
                                      }
                                    } else {
                                      validate53.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/pair/' + i0,
                                          schemaPath:
                                            '#/definitions/DuplicateItem/type',
                                          keyword: 'type',
                                          params: { type: 'object' },
                                          message: 'must be object',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                  var valid1 = _errs20 === errors;
                                  if (!valid1) {
                                    break;
                                  }
                                }
                              } else {
                                validate53.errors = [
                                  {
                                    instancePath: instancePath + '/pair',
                                    schemaPath: '#/properties/pair/type',
                                    keyword: 'type',
                                    params: { type: 'array' },
                                    message: 'must be array',
                                  },
                                ];
                                return false;
                              }
                            }
                            var valid0 = _errs18 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.proposal !== undefined) {
                              let data18 = data.proposal;
                              const _errs40 = errors;
                              if (
                                typeof data18 !== 'string' &&
                                data18 !== null
                              ) {
                                validate53.errors = [
                                  {
                                    instancePath: instancePath + '/proposal',
                                    schemaPath: '#/properties/proposal/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema71.properties.proposal.type,
                                    },
                                    message: 'must be string,null',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs40 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.sampled !== undefined) {
                                let data19 = data.sampled;
                                const _errs42 = errors;
                                if (!(
                                  typeof data19 == 'number' &&
                                  !(data19 % 1) &&
                                  !isNaN(data19)
                                )) {
                                  validate53.errors = [
                                    {
                                      instancePath: instancePath + '/sampled',
                                      schemaPath: '#/properties/sampled/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    },
                                  ];
                                  return false;
                                }
                                if (errors === _errs42) {
                                  if (typeof data19 == 'number') {
                                    if (data19 < 0 || isNaN(data19)) {
                                      validate53.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/sampled',
                                          schemaPath:
                                            '#/properties/sampled/minimum',
                                          keyword: 'minimum',
                                          params: {
                                            comparison: '>=',
                                            limit: 0,
                                          },
                                          message: 'must be >= 0',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                }
                                var valid0 = _errs42 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.scan !== undefined) {
                                  const _errs44 = errors;
                                  if (typeof data.scan !== 'string') {
                                    validate53.errors = [
                                      {
                                        instancePath: instancePath + '/scan',
                                        schemaPath: '#/properties/scan/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs44 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.similar !== undefined) {
                                    let data21 = data.similar;
                                    const _errs46 = errors;
                                    if (!(
                                      typeof data21 == 'number' &&
                                      !(data21 % 1) &&
                                      !isNaN(data21)
                                    )) {
                                      validate53.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/similar',
                                          schemaPath:
                                            '#/properties/similar/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        },
                                      ];
                                      return false;
                                    }
                                    if (errors === _errs46) {
                                      if (typeof data21 == 'number') {
                                        if (data21 < 0 || isNaN(data21)) {
                                          validate53.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/similar',
                                              schemaPath:
                                                '#/properties/similar/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            },
                                          ];
                                          return false;
                                        }
                                      }
                                    }
                                    var valid0 = _errs46 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.skipped !== undefined) {
                                      let data22 = data.skipped;
                                      const _errs48 = errors;
                                      if (!(
                                        typeof data22 == 'number' &&
                                        !(data22 % 1) &&
                                        !isNaN(data22)
                                      )) {
                                        validate53.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/skipped',
                                            schemaPath:
                                              '#/properties/skipped/type',
                                            keyword: 'type',
                                            params: { type: 'integer' },
                                            message: 'must be integer',
                                          },
                                        ];
                                        return false;
                                      }
                                      if (errors === _errs48) {
                                        if (typeof data22 == 'number') {
                                          if (data22 < 0 || isNaN(data22)) {
                                            validate53.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/skipped',
                                                schemaPath:
                                                  '#/properties/skipped/minimum',
                                                keyword: 'minimum',
                                                params: {
                                                  comparison: '>=',
                                                  limit: 0,
                                                },
                                                message: 'must be >= 0',
                                              },
                                            ];
                                            return false;
                                          }
                                        }
                                      }
                                      var valid0 = _errs48 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (data.trashed !== undefined) {
                                        const _errs50 = errors;
                                        if (typeof data.trashed !== 'boolean') {
                                          validate53.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/trashed',
                                              schemaPath:
                                                '#/properties/trashed/type',
                                              keyword: 'type',
                                              params: { type: 'boolean' },
                                              message: 'must be boolean',
                                            },
                                          ];
                                          return false;
                                        }
                                        var valid0 = _errs50 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (data.visited !== undefined) {
                                          let data24 = data.visited;
                                          const _errs52 = errors;
                                          if (!(
                                            typeof data24 == 'number' &&
                                            !(data24 % 1) &&
                                            !isNaN(data24)
                                          )) {
                                            validate53.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/visited',
                                                schemaPath:
                                                  '#/properties/visited/type',
                                                keyword: 'type',
                                                params: { type: 'integer' },
                                                message: 'must be integer',
                                              },
                                            ];
                                            return false;
                                          }
                                          if (errors === _errs52) {
                                            if (typeof data24 == 'number') {
                                              if (data24 < 0 || isNaN(data24)) {
                                                validate53.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath + '/visited',
                                                    schemaPath:
                                                      '#/properties/visited/minimum',
                                                    keyword: 'minimum',
                                                    params: {
                                                      comparison: '>=',
                                                      limit: 0,
                                                    },
                                                    message: 'must be >= 0',
                                                  },
                                                ];
                                                return false;
                                              }
                                            }
                                          }
                                          var valid0 = _errs52 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate53.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate53.errors = vErrors;
  return errors === 0;
}
export const validateCleanup = validate54;
const schema73 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'CleanupPage',
  type: 'object',
  properties: {
    activity: {
      anyOf: [{ $ref: '#/definitions/CleanupActivity' }, { type: 'null' }],
    },
    categories: {
      type: 'array',
      items: { $ref: '#/definitions/CleanupCategory' },
    },
    count: { type: 'integer', format: 'uint', minimum: 0 },
    estimate: { type: ['string', 'null'] },
    execution: {
      anyOf: [{ $ref: '#/definitions/CleanupExecution' }, { type: 'null' }],
    },
    files: { type: 'integer', format: 'uint', minimum: 0 },
    groups: { type: 'integer', format: 'uint', minimum: 0 },
    items: { type: 'array', items: { $ref: '#/definitions/CleanupItem' } },
    logical: { type: 'string' },
    moved: { type: 'integer', format: 'uint', minimum: 0 },
    proposal: { type: ['string', 'null'] },
    scan: { type: 'string' },
    skipped: { type: 'integer', format: 'uint64', minimum: 0 },
    stopped: { type: 'boolean' },
  },
  additionalProperties: false,
  required: [
    'scan',
    'files',
    'skipped',
    'logical',
    'groups',
    'categories',
    'count',
    'items',
    'moved',
    'stopped',
  ],
  definitions: {
    CleanupActivity: {
      type: 'object',
      properties: {
        build: { type: 'boolean' },
        deferred: { type: ['string', 'null'] },
        diskBytesPerSecond: { type: ['string', 'null'] },
        editor: { type: 'boolean' },
        processes: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
        render: { type: 'boolean' },
      },
      additionalProperties: false,
      required: ['build', 'render', 'editor'],
    },
    CleanupCategory: {
      type: 'object',
      properties: {
        advice: { type: 'string' },
        count: { type: 'integer', format: 'uint', minimum: 0 },
        name: { type: 'string' },
      },
      additionalProperties: false,
      required: ['name', 'count', 'advice'],
    },
    CleanupExecution: {
      type: 'object',
      properties: {
        journalIncomplete: { type: 'boolean' },
        results: {
          type: 'array',
          items: { $ref: '#/definitions/CleanupResult' },
        },
      },
      additionalProperties: false,
      required: ['journalIncomplete', 'results'],
    },
    CleanupItem: {
      type: 'object',
      properties: {
        allocated: { type: ['string', 'null'] },
        bytes: { type: 'string' },
        categories: { type: 'array', items: { type: 'string' } },
        caution: { type: 'boolean' },
        excerpt: { type: ['string', 'null'] },
        index: { type: 'integer', format: 'uint', minimum: 0 },
        keeper: { type: ['string', 'null'] },
        modified: { type: 'integer', format: 'int64' },
        path: { type: 'string' },
        picture: { type: ['string', 'null'] },
        reason: { type: 'string' },
        recovery: {
          anyOf: [{ $ref: '#/definitions/RecoveryFactors' }, { type: 'null' }],
        },
        selectable: { type: 'boolean' },
      },
      additionalProperties: false,
      required: [
        'index',
        'path',
        'bytes',
        'modified',
        'categories',
        'caution',
        'reason',
        'selectable',
      ],
    },
    CleanupOutcome: {
      type: 'string',
      enum: ['moved', 'blocked', 'uncertain', 'notStarted'],
    },
    CleanupResult: {
      type: 'object',
      properties: {
        outcome: { $ref: '#/definitions/CleanupOutcome' },
        path: { type: 'string' },
      },
      additionalProperties: false,
      required: ['path', 'outcome'],
    },
    RecoveryFactors: {
      type: 'object',
      properties: {
        impact: { type: 'string' },
        rebuild: { type: 'string' },
        verificationBytes: { type: 'string' },
      },
      additionalProperties: false,
      required: ['rebuild', 'impact', 'verificationBytes'],
    },
  },
};
const schema74 = {
  type: 'object',
  properties: {
    build: { type: 'boolean' },
    deferred: { type: ['string', 'null'] },
    diskBytesPerSecond: { type: ['string', 'null'] },
    editor: { type: 'boolean' },
    processes: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
    render: { type: 'boolean' },
  },
  additionalProperties: false,
  required: ['build', 'render', 'editor'],
};
const schema75 = {
  type: 'object',
  properties: {
    advice: { type: 'string' },
    count: { type: 'integer', format: 'uint', minimum: 0 },
    name: { type: 'string' },
  },
  additionalProperties: false,
  required: ['name', 'count', 'advice'],
};
const schema76 = {
  type: 'object',
  properties: {
    journalIncomplete: { type: 'boolean' },
    results: { type: 'array', items: { $ref: '#/definitions/CleanupResult' } },
  },
  additionalProperties: false,
  required: ['journalIncomplete', 'results'],
};
const schema77 = {
  type: 'object',
  properties: {
    outcome: { $ref: '#/definitions/CleanupOutcome' },
    path: { type: 'string' },
  },
  additionalProperties: false,
  required: ['path', 'outcome'],
};
const schema78 = {
  type: 'string',
  enum: ['moved', 'blocked', 'uncertain', 'notStarted'],
};
function validate56(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.path === undefined && (missing0 = 'path')) ||
        (data.outcome === undefined && (missing0 = 'outcome'))
      ) {
        validate56.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'outcome' || key0 === 'path')) {
            validate56.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.outcome !== undefined) {
            let data0 = data.outcome;
            const _errs2 = errors;
            if (typeof data0 !== 'string') {
              validate56.errors = [
                {
                  instancePath: instancePath + '/outcome',
                  schemaPath: '#/definitions/CleanupOutcome/type',
                  keyword: 'type',
                  params: { type: 'string' },
                  message: 'must be string',
                },
              ];
              return false;
            }
            if (!(
              data0 === 'moved' ||
              data0 === 'blocked' ||
              data0 === 'uncertain' ||
              data0 === 'notStarted'
            )) {
              validate56.errors = [
                {
                  instancePath: instancePath + '/outcome',
                  schemaPath: '#/definitions/CleanupOutcome/enum',
                  keyword: 'enum',
                  params: { allowedValues: schema78.enum },
                  message: 'must be equal to one of the allowed values',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.path !== undefined) {
              const _errs5 = errors;
              if (typeof data.path !== 'string') {
                validate56.errors = [
                  {
                    instancePath: instancePath + '/path',
                    schemaPath: '#/properties/path/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate56.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate56.errors = vErrors;
  return errors === 0;
}
function validate55(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.journalIncomplete === undefined &&
          (missing0 = 'journalIncomplete')) ||
        (data.results === undefined && (missing0 = 'results'))
      ) {
        validate55.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'journalIncomplete' || key0 === 'results')) {
            validate55.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.journalIncomplete !== undefined) {
            const _errs2 = errors;
            if (typeof data.journalIncomplete !== 'boolean') {
              validate55.errors = [
                {
                  instancePath: instancePath + '/journalIncomplete',
                  schemaPath: '#/properties/journalIncomplete/type',
                  keyword: 'type',
                  params: { type: 'boolean' },
                  message: 'must be boolean',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.results !== undefined) {
              let data1 = data.results;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (Array.isArray(data1)) {
                  var valid1 = true;
                  const len0 = data1.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs6 = errors;
                    if (
                      !validate56(data1[i0], {
                        instancePath: instancePath + '/results/' + i0,
                        parentData: data1,
                        parentDataProperty: i0,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate56.errors
                          : vErrors.concat(validate56.errors);
                      errors = vErrors.length;
                    }
                    var valid1 = _errs6 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                } else {
                  validate55.errors = [
                    {
                      instancePath: instancePath + '/results',
                      schemaPath: '#/properties/results/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate55.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate55.errors = vErrors;
  return errors === 0;
}
const schema79 = {
  type: 'object',
  properties: {
    allocated: { type: ['string', 'null'] },
    bytes: { type: 'string' },
    categories: { type: 'array', items: { type: 'string' } },
    caution: { type: 'boolean' },
    excerpt: { type: ['string', 'null'] },
    index: { type: 'integer', format: 'uint', minimum: 0 },
    keeper: { type: ['string', 'null'] },
    modified: { type: 'integer', format: 'int64' },
    path: { type: 'string' },
    picture: { type: ['string', 'null'] },
    reason: { type: 'string' },
    recovery: {
      anyOf: [{ $ref: '#/definitions/RecoveryFactors' }, { type: 'null' }],
    },
    selectable: { type: 'boolean' },
  },
  additionalProperties: false,
  required: [
    'index',
    'path',
    'bytes',
    'modified',
    'categories',
    'caution',
    'reason',
    'selectable',
  ],
};
const schema80 = {
  type: 'object',
  properties: {
    impact: { type: 'string' },
    rebuild: { type: 'string' },
    verificationBytes: { type: 'string' },
  },
  additionalProperties: false,
  required: ['rebuild', 'impact', 'verificationBytes'],
};
function validate59(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.index === undefined && (missing0 = 'index')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.bytes === undefined && (missing0 = 'bytes')) ||
        (data.modified === undefined && (missing0 = 'modified')) ||
        (data.categories === undefined && (missing0 = 'categories')) ||
        (data.caution === undefined && (missing0 = 'caution')) ||
        (data.reason === undefined && (missing0 = 'reason')) ||
        (data.selectable === undefined && (missing0 = 'selectable'))
      ) {
        validate59.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema79.properties, key0)) {
            validate59.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.allocated !== undefined) {
            let data0 = data.allocated;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate59.errors = [
                {
                  instancePath: instancePath + '/allocated',
                  schemaPath: '#/properties/allocated/type',
                  keyword: 'type',
                  params: { type: schema79.properties.allocated.type },
                  message: 'must be string,null',
                },
              ];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bytes !== undefined) {
              const _errs4 = errors;
              if (typeof data.bytes !== 'string') {
                validate59.errors = [
                  {
                    instancePath: instancePath + '/bytes',
                    schemaPath: '#/properties/bytes/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.categories !== undefined) {
                let data2 = data.categories;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data2)) {
                    var valid1 = true;
                    const len0 = data2.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      const _errs8 = errors;
                      if (typeof data2[i0] !== 'string') {
                        validate59.errors = [
                          {
                            instancePath: instancePath + '/categories/' + i0,
                            schemaPath: '#/properties/categories/items/type',
                            keyword: 'type',
                            params: { type: 'string' },
                            message: 'must be string',
                          },
                        ];
                        return false;
                      }
                      var valid1 = _errs8 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  } else {
                    validate59.errors = [
                      {
                        instancePath: instancePath + '/categories',
                        schemaPath: '#/properties/categories/type',
                        keyword: 'type',
                        params: { type: 'array' },
                        message: 'must be array',
                      },
                    ];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.caution !== undefined) {
                  const _errs10 = errors;
                  if (typeof data.caution !== 'boolean') {
                    validate59.errors = [
                      {
                        instancePath: instancePath + '/caution',
                        schemaPath: '#/properties/caution/type',
                        keyword: 'type',
                        params: { type: 'boolean' },
                        message: 'must be boolean',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs10 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.excerpt !== undefined) {
                    let data5 = data.excerpt;
                    const _errs12 = errors;
                    if (typeof data5 !== 'string' && data5 !== null) {
                      validate59.errors = [
                        {
                          instancePath: instancePath + '/excerpt',
                          schemaPath: '#/properties/excerpt/type',
                          keyword: 'type',
                          params: { type: schema79.properties.excerpt.type },
                          message: 'must be string,null',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs12 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.index !== undefined) {
                      let data6 = data.index;
                      const _errs14 = errors;
                      if (!(
                        typeof data6 == 'number' &&
                        !(data6 % 1) &&
                        !isNaN(data6)
                      )) {
                        validate59.errors = [
                          {
                            instancePath: instancePath + '/index',
                            schemaPath: '#/properties/index/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs14) {
                        if (typeof data6 == 'number') {
                          if (data6 < 0 || isNaN(data6)) {
                            validate59.errors = [
                              {
                                instancePath: instancePath + '/index',
                                schemaPath: '#/properties/index/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid0 = _errs14 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.keeper !== undefined) {
                        let data7 = data.keeper;
                        const _errs16 = errors;
                        if (typeof data7 !== 'string' && data7 !== null) {
                          validate59.errors = [
                            {
                              instancePath: instancePath + '/keeper',
                              schemaPath: '#/properties/keeper/type',
                              keyword: 'type',
                              params: { type: schema79.properties.keeper.type },
                              message: 'must be string,null',
                            },
                          ];
                          return false;
                        }
                        var valid0 = _errs16 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.modified !== undefined) {
                          let data8 = data.modified;
                          const _errs18 = errors;
                          if (!(
                            typeof data8 == 'number' &&
                            !(data8 % 1) &&
                            !isNaN(data8)
                          )) {
                            validate59.errors = [
                              {
                                instancePath: instancePath + '/modified',
                                schemaPath: '#/properties/modified/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs18 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.path !== undefined) {
                            const _errs20 = errors;
                            if (typeof data.path !== 'string') {
                              validate59.errors = [
                                {
                                  instancePath: instancePath + '/path',
                                  schemaPath: '#/properties/path/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs20 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.picture !== undefined) {
                              let data10 = data.picture;
                              const _errs22 = errors;
                              if (
                                typeof data10 !== 'string' &&
                                data10 !== null
                              ) {
                                validate59.errors = [
                                  {
                                    instancePath: instancePath + '/picture',
                                    schemaPath: '#/properties/picture/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema79.properties.picture.type,
                                    },
                                    message: 'must be string,null',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs22 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.reason !== undefined) {
                                const _errs24 = errors;
                                if (typeof data.reason !== 'string') {
                                  validate59.errors = [
                                    {
                                      instancePath: instancePath + '/reason',
                                      schemaPath: '#/properties/reason/type',
                                      keyword: 'type',
                                      params: { type: 'string' },
                                      message: 'must be string',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs24 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.recovery !== undefined) {
                                  let data12 = data.recovery;
                                  const _errs26 = errors;
                                  const _errs27 = errors;
                                  let valid2 = false;
                                  const _errs28 = errors;
                                  const _errs29 = errors;
                                  if (errors === _errs29) {
                                    if (
                                      data12 &&
                                      typeof data12 == 'object' &&
                                      !Array.isArray(data12)
                                    ) {
                                      let missing1;
                                      if (
                                        (data12.rebuild === undefined &&
                                          (missing1 = 'rebuild')) ||
                                        (data12.impact === undefined &&
                                          (missing1 = 'impact')) ||
                                        (data12.verificationBytes ===
                                          undefined &&
                                          (missing1 = 'verificationBytes'))
                                      ) {
                                        const err0 = {
                                          instancePath:
                                            instancePath + '/recovery',
                                          schemaPath:
                                            '#/definitions/RecoveryFactors/required',
                                          keyword: 'required',
                                          params: { missingProperty: missing1 },
                                          message:
                                            "must have required property '" +
                                            missing1 +
                                            "'",
                                        };
                                        if (vErrors === null) {
                                          vErrors = [err0];
                                        } else {
                                          vErrors.push(err0);
                                        }
                                        errors++;
                                      } else {
                                        const _errs31 = errors;
                                        for (const key1 in data12) {
                                          if (!(
                                            key1 === 'impact' ||
                                            key1 === 'rebuild' ||
                                            key1 === 'verificationBytes'
                                          )) {
                                            const err1 = {
                                              instancePath:
                                                instancePath + '/recovery',
                                              schemaPath:
                                                '#/definitions/RecoveryFactors/additionalProperties',
                                              keyword: 'additionalProperties',
                                              params: {
                                                additionalProperty: key1,
                                              },
                                              message:
                                                'must NOT have additional properties',
                                            };
                                            if (vErrors === null) {
                                              vErrors = [err1];
                                            } else {
                                              vErrors.push(err1);
                                            }
                                            errors++;
                                            break;
                                          }
                                        }
                                        if (_errs31 === errors) {
                                          if (data12.impact !== undefined) {
                                            const _errs32 = errors;
                                            if (
                                              typeof data12.impact !== 'string'
                                            ) {
                                              const err2 = {
                                                instancePath:
                                                  instancePath +
                                                  '/recovery/impact',
                                                schemaPath:
                                                  '#/definitions/RecoveryFactors/properties/impact/type',
                                                keyword: 'type',
                                                params: { type: 'string' },
                                                message: 'must be string',
                                              };
                                              if (vErrors === null) {
                                                vErrors = [err2];
                                              } else {
                                                vErrors.push(err2);
                                              }
                                              errors++;
                                            }
                                            var valid4 = _errs32 === errors;
                                          } else {
                                            var valid4 = true;
                                          }
                                          if (valid4) {
                                            if (data12.rebuild !== undefined) {
                                              const _errs34 = errors;
                                              if (
                                                typeof data12.rebuild !==
                                                'string'
                                              ) {
                                                const err3 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/recovery/rebuild',
                                                  schemaPath:
                                                    '#/definitions/RecoveryFactors/properties/rebuild/type',
                                                  keyword: 'type',
                                                  params: { type: 'string' },
                                                  message: 'must be string',
                                                };
                                                if (vErrors === null) {
                                                  vErrors = [err3];
                                                } else {
                                                  vErrors.push(err3);
                                                }
                                                errors++;
                                              }
                                              var valid4 = _errs34 === errors;
                                            } else {
                                              var valid4 = true;
                                            }
                                            if (valid4) {
                                              if (
                                                data12.verificationBytes !==
                                                undefined
                                              ) {
                                                const _errs36 = errors;
                                                if (
                                                  typeof data12.verificationBytes !==
                                                  'string'
                                                ) {
                                                  const err4 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/recovery/verificationBytes',
                                                    schemaPath:
                                                      '#/definitions/RecoveryFactors/properties/verificationBytes/type',
                                                    keyword: 'type',
                                                    params: { type: 'string' },
                                                    message: 'must be string',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err4];
                                                  } else {
                                                    vErrors.push(err4);
                                                  }
                                                  errors++;
                                                }
                                                var valid4 = _errs36 === errors;
                                              } else {
                                                var valid4 = true;
                                              }
                                            }
                                          }
                                        }
                                      }
                                    } else {
                                      const err5 = {
                                        instancePath:
                                          instancePath + '/recovery',
                                        schemaPath:
                                          '#/definitions/RecoveryFactors/type',
                                        keyword: 'type',
                                        params: { type: 'object' },
                                        message: 'must be object',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err5];
                                      } else {
                                        vErrors.push(err5);
                                      }
                                      errors++;
                                    }
                                  }
                                  var _valid0 = _errs28 === errors;
                                  valid2 = valid2 || _valid0;
                                  if (!valid2) {
                                    const _errs38 = errors;
                                    if (data12 !== null) {
                                      const err6 = {
                                        instancePath:
                                          instancePath + '/recovery',
                                        schemaPath:
                                          '#/properties/recovery/anyOf/1/type',
                                        keyword: 'type',
                                        params: { type: 'null' },
                                        message: 'must be null',
                                      };
                                      if (vErrors === null) {
                                        vErrors = [err6];
                                      } else {
                                        vErrors.push(err6);
                                      }
                                      errors++;
                                    }
                                    var _valid0 = _errs38 === errors;
                                    valid2 = valid2 || _valid0;
                                  }
                                  if (!valid2) {
                                    const err7 = {
                                      instancePath: instancePath + '/recovery',
                                      schemaPath: '#/properties/recovery/anyOf',
                                      keyword: 'anyOf',
                                      params: {},
                                      message: 'must match a schema in anyOf',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err7];
                                    } else {
                                      vErrors.push(err7);
                                    }
                                    errors++;
                                    validate59.errors = vErrors;
                                    return false;
                                  } else {
                                    errors = _errs27;
                                    if (vErrors !== null) {
                                      if (_errs27) {
                                        vErrors.length = _errs27;
                                      } else {
                                        vErrors = null;
                                      }
                                    }
                                  }
                                  var valid0 = _errs26 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.selectable !== undefined) {
                                    const _errs40 = errors;
                                    if (typeof data.selectable !== 'boolean') {
                                      validate59.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/selectable',
                                          schemaPath:
                                            '#/properties/selectable/type',
                                          keyword: 'type',
                                          params: { type: 'boolean' },
                                          message: 'must be boolean',
                                        },
                                      ];
                                      return false;
                                    }
                                    var valid0 = _errs40 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate59.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate59.errors = vErrors;
  return errors === 0;
}
function validate54(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data } = {},
) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.scan === undefined && (missing0 = 'scan')) ||
        (data.files === undefined && (missing0 = 'files')) ||
        (data.skipped === undefined && (missing0 = 'skipped')) ||
        (data.logical === undefined && (missing0 = 'logical')) ||
        (data.groups === undefined && (missing0 = 'groups')) ||
        (data.categories === undefined && (missing0 = 'categories')) ||
        (data.count === undefined && (missing0 = 'count')) ||
        (data.items === undefined && (missing0 = 'items')) ||
        (data.moved === undefined && (missing0 = 'moved')) ||
        (data.stopped === undefined && (missing0 = 'stopped'))
      ) {
        validate54.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func2.call(schema73.properties, key0)) {
            validate54.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.activity !== undefined) {
            let data0 = data.activity;
            const _errs2 = errors;
            const _errs3 = errors;
            let valid1 = false;
            const _errs4 = errors;
            const _errs5 = errors;
            if (errors === _errs5) {
              if (data0 && typeof data0 == 'object' && !Array.isArray(data0)) {
                let missing1;
                if (
                  (data0.build === undefined && (missing1 = 'build')) ||
                  (data0.render === undefined && (missing1 = 'render')) ||
                  (data0.editor === undefined && (missing1 = 'editor'))
                ) {
                  const err0 = {
                    instancePath: instancePath + '/activity',
                    schemaPath: '#/definitions/CleanupActivity/required',
                    keyword: 'required',
                    params: { missingProperty: missing1 },
                    message: "must have required property '" + missing1 + "'",
                  };
                  if (vErrors === null) {
                    vErrors = [err0];
                  } else {
                    vErrors.push(err0);
                  }
                  errors++;
                } else {
                  const _errs7 = errors;
                  for (const key1 in data0) {
                    if (!(
                      key1 === 'build' ||
                      key1 === 'deferred' ||
                      key1 === 'diskBytesPerSecond' ||
                      key1 === 'editor' ||
                      key1 === 'processes' ||
                      key1 === 'render'
                    )) {
                      const err1 = {
                        instancePath: instancePath + '/activity',
                        schemaPath:
                          '#/definitions/CleanupActivity/additionalProperties',
                        keyword: 'additionalProperties',
                        params: { additionalProperty: key1 },
                        message: 'must NOT have additional properties',
                      };
                      if (vErrors === null) {
                        vErrors = [err1];
                      } else {
                        vErrors.push(err1);
                      }
                      errors++;
                      break;
                    }
                  }
                  if (_errs7 === errors) {
                    if (data0.build !== undefined) {
                      const _errs8 = errors;
                      if (typeof data0.build !== 'boolean') {
                        const err2 = {
                          instancePath: instancePath + '/activity/build',
                          schemaPath:
                            '#/definitions/CleanupActivity/properties/build/type',
                          keyword: 'type',
                          params: { type: 'boolean' },
                          message: 'must be boolean',
                        };
                        if (vErrors === null) {
                          vErrors = [err2];
                        } else {
                          vErrors.push(err2);
                        }
                        errors++;
                      }
                      var valid3 = _errs8 === errors;
                    } else {
                      var valid3 = true;
                    }
                    if (valid3) {
                      if (data0.deferred !== undefined) {
                        let data2 = data0.deferred;
                        const _errs10 = errors;
                        if (typeof data2 !== 'string' && data2 !== null) {
                          const err3 = {
                            instancePath: instancePath + '/activity/deferred',
                            schemaPath:
                              '#/definitions/CleanupActivity/properties/deferred/type',
                            keyword: 'type',
                            params: { type: schema74.properties.deferred.type },
                            message: 'must be string,null',
                          };
                          if (vErrors === null) {
                            vErrors = [err3];
                          } else {
                            vErrors.push(err3);
                          }
                          errors++;
                        }
                        var valid3 = _errs10 === errors;
                      } else {
                        var valid3 = true;
                      }
                      if (valid3) {
                        if (data0.diskBytesPerSecond !== undefined) {
                          let data3 = data0.diskBytesPerSecond;
                          const _errs12 = errors;
                          if (typeof data3 !== 'string' && data3 !== null) {
                            const err4 = {
                              instancePath:
                                instancePath + '/activity/diskBytesPerSecond',
                              schemaPath:
                                '#/definitions/CleanupActivity/properties/diskBytesPerSecond/type',
                              keyword: 'type',
                              params: {
                                type: schema74.properties.diskBytesPerSecond
                                  .type,
                              },
                              message: 'must be string,null',
                            };
                            if (vErrors === null) {
                              vErrors = [err4];
                            } else {
                              vErrors.push(err4);
                            }
                            errors++;
                          }
                          var valid3 = _errs12 === errors;
                        } else {
                          var valid3 = true;
                        }
                        if (valid3) {
                          if (data0.editor !== undefined) {
                            const _errs14 = errors;
                            if (typeof data0.editor !== 'boolean') {
                              const err5 = {
                                instancePath: instancePath + '/activity/editor',
                                schemaPath:
                                  '#/definitions/CleanupActivity/properties/editor/type',
                                keyword: 'type',
                                params: { type: 'boolean' },
                                message: 'must be boolean',
                              };
                              if (vErrors === null) {
                                vErrors = [err5];
                              } else {
                                vErrors.push(err5);
                              }
                              errors++;
                            }
                            var valid3 = _errs14 === errors;
                          } else {
                            var valid3 = true;
                          }
                          if (valid3) {
                            if (data0.processes !== undefined) {
                              let data5 = data0.processes;
                              const _errs16 = errors;
                              if (
                                !(
                                  typeof data5 == 'number' &&
                                  !(data5 % 1) &&
                                  !isNaN(data5)
                                ) &&
                                data5 !== null
                              ) {
                                const err6 = {
                                  instancePath:
                                    instancePath + '/activity/processes',
                                  schemaPath:
                                    '#/definitions/CleanupActivity/properties/processes/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema74.properties.processes.type,
                                  },
                                  message: 'must be integer,null',
                                };
                                if (vErrors === null) {
                                  vErrors = [err6];
                                } else {
                                  vErrors.push(err6);
                                }
                                errors++;
                              }
                              if (errors === _errs16) {
                                if (typeof data5 == 'number') {
                                  if (data5 < 0 || isNaN(data5)) {
                                    const err7 = {
                                      instancePath:
                                        instancePath + '/activity/processes',
                                      schemaPath:
                                        '#/definitions/CleanupActivity/properties/processes/minimum',
                                      keyword: 'minimum',
                                      params: { comparison: '>=', limit: 0 },
                                      message: 'must be >= 0',
                                    };
                                    if (vErrors === null) {
                                      vErrors = [err7];
                                    } else {
                                      vErrors.push(err7);
                                    }
                                    errors++;
                                  }
                                }
                              }
                              var valid3 = _errs16 === errors;
                            } else {
                              var valid3 = true;
                            }
                            if (valid3) {
                              if (data0.render !== undefined) {
                                const _errs18 = errors;
                                if (typeof data0.render !== 'boolean') {
                                  const err8 = {
                                    instancePath:
                                      instancePath + '/activity/render',
                                    schemaPath:
                                      '#/definitions/CleanupActivity/properties/render/type',
                                    keyword: 'type',
                                    params: { type: 'boolean' },
                                    message: 'must be boolean',
                                  };
                                  if (vErrors === null) {
                                    vErrors = [err8];
                                  } else {
                                    vErrors.push(err8);
                                  }
                                  errors++;
                                }
                                var valid3 = _errs18 === errors;
                              } else {
                                var valid3 = true;
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              } else {
                const err9 = {
                  instancePath: instancePath + '/activity',
                  schemaPath: '#/definitions/CleanupActivity/type',
                  keyword: 'type',
                  params: { type: 'object' },
                  message: 'must be object',
                };
                if (vErrors === null) {
                  vErrors = [err9];
                } else {
                  vErrors.push(err9);
                }
                errors++;
              }
            }
            var _valid0 = _errs4 === errors;
            valid1 = valid1 || _valid0;
            if (!valid1) {
              const _errs20 = errors;
              if (data0 !== null) {
                const err10 = {
                  instancePath: instancePath + '/activity',
                  schemaPath: '#/properties/activity/anyOf/1/type',
                  keyword: 'type',
                  params: { type: 'null' },
                  message: 'must be null',
                };
                if (vErrors === null) {
                  vErrors = [err10];
                } else {
                  vErrors.push(err10);
                }
                errors++;
              }
              var _valid0 = _errs20 === errors;
              valid1 = valid1 || _valid0;
            }
            if (!valid1) {
              const err11 = {
                instancePath: instancePath + '/activity',
                schemaPath: '#/properties/activity/anyOf',
                keyword: 'anyOf',
                params: {},
                message: 'must match a schema in anyOf',
              };
              if (vErrors === null) {
                vErrors = [err11];
              } else {
                vErrors.push(err11);
              }
              errors++;
              validate54.errors = vErrors;
              return false;
            } else {
              errors = _errs3;
              if (vErrors !== null) {
                if (_errs3) {
                  vErrors.length = _errs3;
                } else {
                  vErrors = null;
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.categories !== undefined) {
              let data7 = data.categories;
              const _errs22 = errors;
              if (errors === _errs22) {
                if (Array.isArray(data7)) {
                  var valid4 = true;
                  const len0 = data7.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    let data8 = data7[i0];
                    const _errs24 = errors;
                    const _errs25 = errors;
                    if (errors === _errs25) {
                      if (
                        data8 &&
                        typeof data8 == 'object' &&
                        !Array.isArray(data8)
                      ) {
                        let missing2;
                        if (
                          (data8.name === undefined && (missing2 = 'name')) ||
                          (data8.count === undefined && (missing2 = 'count')) ||
                          (data8.advice === undefined && (missing2 = 'advice'))
                        ) {
                          validate54.errors = [
                            {
                              instancePath: instancePath + '/categories/' + i0,
                              schemaPath:
                                '#/definitions/CleanupCategory/required',
                              keyword: 'required',
                              params: { missingProperty: missing2 },
                              message:
                                "must have required property '" +
                                missing2 +
                                "'",
                            },
                          ];
                          return false;
                        } else {
                          const _errs27 = errors;
                          for (const key2 in data8) {
                            if (!(
                              key2 === 'advice' ||
                              key2 === 'count' ||
                              key2 === 'name'
                            )) {
                              validate54.errors = [
                                {
                                  instancePath:
                                    instancePath + '/categories/' + i0,
                                  schemaPath:
                                    '#/definitions/CleanupCategory/additionalProperties',
                                  keyword: 'additionalProperties',
                                  params: { additionalProperty: key2 },
                                  message:
                                    'must NOT have additional properties',
                                },
                              ];
                              return false;
                              break;
                            }
                          }
                          if (_errs27 === errors) {
                            if (data8.advice !== undefined) {
                              const _errs28 = errors;
                              if (typeof data8.advice !== 'string') {
                                validate54.errors = [
                                  {
                                    instancePath:
                                      instancePath +
                                      '/categories/' +
                                      i0 +
                                      '/advice',
                                    schemaPath:
                                      '#/definitions/CleanupCategory/properties/advice/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid6 = _errs28 === errors;
                            } else {
                              var valid6 = true;
                            }
                            if (valid6) {
                              if (data8.count !== undefined) {
                                let data10 = data8.count;
                                const _errs30 = errors;
                                if (!(
                                  typeof data10 == 'number' &&
                                  !(data10 % 1) &&
                                  !isNaN(data10)
                                )) {
                                  validate54.errors = [
                                    {
                                      instancePath:
                                        instancePath +
                                        '/categories/' +
                                        i0 +
                                        '/count',
                                      schemaPath:
                                        '#/definitions/CleanupCategory/properties/count/type',
                                      keyword: 'type',
                                      params: { type: 'integer' },
                                      message: 'must be integer',
                                    },
                                  ];
                                  return false;
                                }
                                if (errors === _errs30) {
                                  if (typeof data10 == 'number') {
                                    if (data10 < 0 || isNaN(data10)) {
                                      validate54.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/categories/' +
                                            i0 +
                                            '/count',
                                          schemaPath:
                                            '#/definitions/CleanupCategory/properties/count/minimum',
                                          keyword: 'minimum',
                                          params: {
                                            comparison: '>=',
                                            limit: 0,
                                          },
                                          message: 'must be >= 0',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                }
                                var valid6 = _errs30 === errors;
                              } else {
                                var valid6 = true;
                              }
                              if (valid6) {
                                if (data8.name !== undefined) {
                                  const _errs32 = errors;
                                  if (typeof data8.name !== 'string') {
                                    validate54.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/categories/' +
                                          i0 +
                                          '/name',
                                        schemaPath:
                                          '#/definitions/CleanupCategory/properties/name/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid6 = _errs32 === errors;
                                } else {
                                  var valid6 = true;
                                }
                              }
                            }
                          }
                        }
                      } else {
                        validate54.errors = [
                          {
                            instancePath: instancePath + '/categories/' + i0,
                            schemaPath: '#/definitions/CleanupCategory/type',
                            keyword: 'type',
                            params: { type: 'object' },
                            message: 'must be object',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid4 = _errs24 === errors;
                    if (!valid4) {
                      break;
                    }
                  }
                } else {
                  validate54.errors = [
                    {
                      instancePath: instancePath + '/categories',
                      schemaPath: '#/properties/categories/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs22 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.count !== undefined) {
                let data12 = data.count;
                const _errs34 = errors;
                if (!(
                  typeof data12 == 'number' &&
                  !(data12 % 1) &&
                  !isNaN(data12)
                )) {
                  validate54.errors = [
                    {
                      instancePath: instancePath + '/count',
                      schemaPath: '#/properties/count/type',
                      keyword: 'type',
                      params: { type: 'integer' },
                      message: 'must be integer',
                    },
                  ];
                  return false;
                }
                if (errors === _errs34) {
                  if (typeof data12 == 'number') {
                    if (data12 < 0 || isNaN(data12)) {
                      validate54.errors = [
                        {
                          instancePath: instancePath + '/count',
                          schemaPath: '#/properties/count/minimum',
                          keyword: 'minimum',
                          params: { comparison: '>=', limit: 0 },
                          message: 'must be >= 0',
                        },
                      ];
                      return false;
                    }
                  }
                }
                var valid0 = _errs34 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.estimate !== undefined) {
                  let data13 = data.estimate;
                  const _errs36 = errors;
                  if (typeof data13 !== 'string' && data13 !== null) {
                    validate54.errors = [
                      {
                        instancePath: instancePath + '/estimate',
                        schemaPath: '#/properties/estimate/type',
                        keyword: 'type',
                        params: { type: schema73.properties.estimate.type },
                        message: 'must be string,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs36 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.execution !== undefined) {
                    let data14 = data.execution;
                    const _errs38 = errors;
                    const _errs39 = errors;
                    let valid7 = false;
                    const _errs40 = errors;
                    if (
                      !validate55(data14, {
                        instancePath: instancePath + '/execution',
                        parentData: data,
                        parentDataProperty: 'execution',
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate55.errors
                          : vErrors.concat(validate55.errors);
                      errors = vErrors.length;
                    }
                    var _valid1 = _errs40 === errors;
                    valid7 = valid7 || _valid1;
                    if (!valid7) {
                      const _errs41 = errors;
                      if (data14 !== null) {
                        const err12 = {
                          instancePath: instancePath + '/execution',
                          schemaPath: '#/properties/execution/anyOf/1/type',
                          keyword: 'type',
                          params: { type: 'null' },
                          message: 'must be null',
                        };
                        if (vErrors === null) {
                          vErrors = [err12];
                        } else {
                          vErrors.push(err12);
                        }
                        errors++;
                      }
                      var _valid1 = _errs41 === errors;
                      valid7 = valid7 || _valid1;
                    }
                    if (!valid7) {
                      const err13 = {
                        instancePath: instancePath + '/execution',
                        schemaPath: '#/properties/execution/anyOf',
                        keyword: 'anyOf',
                        params: {},
                        message: 'must match a schema in anyOf',
                      };
                      if (vErrors === null) {
                        vErrors = [err13];
                      } else {
                        vErrors.push(err13);
                      }
                      errors++;
                      validate54.errors = vErrors;
                      return false;
                    } else {
                      errors = _errs39;
                      if (vErrors !== null) {
                        if (_errs39) {
                          vErrors.length = _errs39;
                        } else {
                          vErrors = null;
                        }
                      }
                    }
                    var valid0 = _errs38 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.files !== undefined) {
                      let data15 = data.files;
                      const _errs43 = errors;
                      if (!(
                        typeof data15 == 'number' &&
                        !(data15 % 1) &&
                        !isNaN(data15)
                      )) {
                        validate54.errors = [
                          {
                            instancePath: instancePath + '/files',
                            schemaPath: '#/properties/files/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs43) {
                        if (typeof data15 == 'number') {
                          if (data15 < 0 || isNaN(data15)) {
                            validate54.errors = [
                              {
                                instancePath: instancePath + '/files',
                                schemaPath: '#/properties/files/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid0 = _errs43 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.groups !== undefined) {
                        let data16 = data.groups;
                        const _errs45 = errors;
                        if (!(
                          typeof data16 == 'number' &&
                          !(data16 % 1) &&
                          !isNaN(data16)
                        )) {
                          validate54.errors = [
                            {
                              instancePath: instancePath + '/groups',
                              schemaPath: '#/properties/groups/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs45) {
                          if (typeof data16 == 'number') {
                            if (data16 < 0 || isNaN(data16)) {
                              validate54.errors = [
                                {
                                  instancePath: instancePath + '/groups',
                                  schemaPath: '#/properties/groups/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                        var valid0 = _errs45 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.items !== undefined) {
                          let data17 = data.items;
                          const _errs47 = errors;
                          if (errors === _errs47) {
                            if (Array.isArray(data17)) {
                              var valid8 = true;
                              const len1 = data17.length;
                              for (let i1 = 0; i1 < len1; i1++) {
                                const _errs49 = errors;
                                if (
                                  !validate59(data17[i1], {
                                    instancePath: instancePath + '/items/' + i1,
                                    parentData: data17,
                                    parentDataProperty: i1,
                                    rootData,
                                  })
                                ) {
                                  vErrors =
                                    vErrors === null
                                      ? validate59.errors
                                      : vErrors.concat(validate59.errors);
                                  errors = vErrors.length;
                                }
                                var valid8 = _errs49 === errors;
                                if (!valid8) {
                                  break;
                                }
                              }
                            } else {
                              validate54.errors = [
                                {
                                  instancePath: instancePath + '/items',
                                  schemaPath: '#/properties/items/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid0 = _errs47 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.logical !== undefined) {
                            const _errs50 = errors;
                            if (typeof data.logical !== 'string') {
                              validate54.errors = [
                                {
                                  instancePath: instancePath + '/logical',
                                  schemaPath: '#/properties/logical/type',
                                  keyword: 'type',
                                  params: { type: 'string' },
                                  message: 'must be string',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs50 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.moved !== undefined) {
                              let data20 = data.moved;
                              const _errs52 = errors;
                              if (!(
                                typeof data20 == 'number' &&
                                !(data20 % 1) &&
                                !isNaN(data20)
                              )) {
                                validate54.errors = [
                                  {
                                    instancePath: instancePath + '/moved',
                                    schemaPath: '#/properties/moved/type',
                                    keyword: 'type',
                                    params: { type: 'integer' },
                                    message: 'must be integer',
                                  },
                                ];
                                return false;
                              }
                              if (errors === _errs52) {
                                if (typeof data20 == 'number') {
                                  if (data20 < 0 || isNaN(data20)) {
                                    validate54.errors = [
                                      {
                                        instancePath: instancePath + '/moved',
                                        schemaPath:
                                          '#/properties/moved/minimum',
                                        keyword: 'minimum',
                                        params: { comparison: '>=', limit: 0 },
                                        message: 'must be >= 0',
                                      },
                                    ];
                                    return false;
                                  }
                                }
                              }
                              var valid0 = _errs52 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.proposal !== undefined) {
                                let data21 = data.proposal;
                                const _errs54 = errors;
                                if (
                                  typeof data21 !== 'string' &&
                                  data21 !== null
                                ) {
                                  validate54.errors = [
                                    {
                                      instancePath: instancePath + '/proposal',
                                      schemaPath: '#/properties/proposal/type',
                                      keyword: 'type',
                                      params: {
                                        type: schema73.properties.proposal.type,
                                      },
                                      message: 'must be string,null',
                                    },
                                  ];
                                  return false;
                                }
                                var valid0 = _errs54 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.scan !== undefined) {
                                  const _errs56 = errors;
                                  if (typeof data.scan !== 'string') {
                                    validate54.errors = [
                                      {
                                        instancePath: instancePath + '/scan',
                                        schemaPath: '#/properties/scan/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                  var valid0 = _errs56 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.skipped !== undefined) {
                                    let data23 = data.skipped;
                                    const _errs58 = errors;
                                    if (!(
                                      typeof data23 == 'number' &&
                                      !(data23 % 1) &&
                                      !isNaN(data23)
                                    )) {
                                      validate54.errors = [
                                        {
                                          instancePath:
                                            instancePath + '/skipped',
                                          schemaPath:
                                            '#/properties/skipped/type',
                                          keyword: 'type',
                                          params: { type: 'integer' },
                                          message: 'must be integer',
                                        },
                                      ];
                                      return false;
                                    }
                                    if (errors === _errs58) {
                                      if (typeof data23 == 'number') {
                                        if (data23 < 0 || isNaN(data23)) {
                                          validate54.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/skipped',
                                              schemaPath:
                                                '#/properties/skipped/minimum',
                                              keyword: 'minimum',
                                              params: {
                                                comparison: '>=',
                                                limit: 0,
                                              },
                                              message: 'must be >= 0',
                                            },
                                          ];
                                          return false;
                                        }
                                      }
                                    }
                                    var valid0 = _errs58 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.stopped !== undefined) {
                                      const _errs60 = errors;
                                      if (typeof data.stopped !== 'boolean') {
                                        validate54.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/stopped',
                                            schemaPath:
                                              '#/properties/stopped/type',
                                            keyword: 'type',
                                            params: { type: 'boolean' },
                                            message: 'must be boolean',
                                          },
                                        ];
                                        return false;
                                      }
                                      var valid0 = _errs60 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate54.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate54.errors = vErrors;
  return errors === 0;
}
