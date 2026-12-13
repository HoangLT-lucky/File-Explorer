'use strict';
export const validateUsage = validate10;
const schema11 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageView',
  type: 'object',
  properties: {
    catalogCount: { type: 'integer', format: 'uint', default: 0, minimum: 0 },
    catalogPartial: { type: 'boolean', default: false },
    categories: {
      type: 'array',
      default: [],
      items: { $ref: '#/definitions/UsageCategoryView' },
    },
    errors: { type: 'string' },
    excluded: { type: 'string' },
    exclusionReasons: {
      type: 'object',
      additionalProperties: { type: 'string' },
      default: {},
    },
    files: { type: 'string' },
    finished: { type: 'boolean' },
    jobId: { type: ['string', 'null'] },
    nodes: { type: 'array', items: { $ref: '#/definitions/UsageNodeView' } },
    observedExcludedBytes: { type: 'string', default: '' },
    partial: { type: 'boolean' },
    state: { type: 'string', default: '' },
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
        bytes: { type: 'string' },
        name: { type: 'string' },
        parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
        path: { $ref: '#/definitions/BrowsePath' },
      },
      additionalProperties: false,
      required: ['name', 'path', 'bytes'],
    },
  },
};
const schema12 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    files: { type: 'string' },
    name: { type: 'string' },
  },
  additionalProperties: false,
  required: ['name', 'bytes', 'files'],
};
const func2 = Object.prototype.hasOwnProperty;
const schema13 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    name: { type: 'string' },
    parent: { type: ['integer', 'null'], format: 'uint', minimum: 0 },
    path: { $ref: '#/definitions/BrowsePath' },
  },
  additionalProperties: false,
  required: ['name', 'path', 'bytes'],
};
const schema14 = {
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
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.bytes === undefined && (missing0 = 'bytes'))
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
            key0 === 'bytes' ||
            key0 === 'name' ||
            key0 === 'parent' ||
            key0 === 'path'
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
          if (data.bytes !== undefined) {
            const _errs2 = errors;
            if (typeof data.bytes !== 'string') {
              validate11.errors = [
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
            if (data.name !== undefined) {
              const _errs4 = errors;
              if (typeof data.name !== 'string') {
                validate11.errors = [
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
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.parent !== undefined) {
                let data2 = data.parent;
                const _errs6 = errors;
                if (
                  !(
                    typeof data2 == 'number' &&
                    !(data2 % 1) &&
                    !isNaN(data2)
                  ) &&
                  data2 !== null
                ) {
                  validate11.errors = [
                    {
                      instancePath: instancePath + '/parent',
                      schemaPath: '#/properties/parent/type',
                      keyword: 'type',
                      params: { type: schema13.properties.parent.type },
                      message: 'must be integer,null',
                    },
                  ];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == 'number') {
                    if (data2 < 0 || isNaN(data2)) {
                      validate11.errors = [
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
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.path !== undefined) {
                  let data3 = data.path;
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
                          instancePath: instancePath + '/path',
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
                                  if (errors === _errs16) {
                                    if (typeof data5 == 'number') {
                                      if (data5 > 255 || isNaN(data5)) {
                                        const err3 = {
                                          instancePath:
                                            instancePath + '/path/Unix/' + i0,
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
                                              instancePath + '/path/Unix/' + i0,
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
                          instancePath: instancePath + '/path',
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
                                  if (errors === _errs23) {
                                    if (typeof data7 == 'number') {
                                      if (data7 > 65535 || isNaN(data7)) {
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
                                        if (data7 < 0 || isNaN(data7)) {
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
                                  var valid6 = _errs23 === errors;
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
                    validate11.errors = vErrors;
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
function validate10(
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
        validate10.errors = [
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
          if (!func2.call(schema11.properties, key0)) {
            validate10.errors = [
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
          if (data.catalogCount !== undefined) {
            let data0 = data.catalogCount;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate10.errors = [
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
            if (errors === _errs2) {
              if (typeof data0 == 'number') {
                if (data0 < 0 || isNaN(data0)) {
                  validate10.errors = [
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
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.catalogPartial !== undefined) {
              const _errs4 = errors;
              if (typeof data.catalogPartial !== 'boolean') {
                validate10.errors = [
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
                            validate10.errors = [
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
                                validate10.errors = [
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
                                  validate10.errors = [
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
                                    validate10.errors = [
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
                                      validate10.errors = [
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
                          validate10.errors = [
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
                    validate10.errors = [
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
                if (data.errors !== undefined) {
                  const _errs18 = errors;
                  if (typeof data.errors !== 'string') {
                    validate10.errors = [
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
                  var valid0 = _errs18 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.excluded !== undefined) {
                    const _errs20 = errors;
                    if (typeof data.excluded !== 'string') {
                      validate10.errors = [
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
                    if (data.exclusionReasons !== undefined) {
                      let data9 = data.exclusionReasons;
                      const _errs22 = errors;
                      if (errors === _errs22) {
                        if (
                          data9 &&
                          typeof data9 == 'object' &&
                          !Array.isArray(data9)
                        ) {
                          for (const key2 in data9) {
                            const _errs25 = errors;
                            if (typeof data9[key2] !== 'string') {
                              validate10.errors = [
                                {
                                  instancePath:
                                    instancePath +
                                    '/exclusionReasons/' +
                                    key2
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
                            var valid4 = _errs25 === errors;
                            if (!valid4) {
                              break;
                            }
                          }
                        } else {
                          validate10.errors = [
                            {
                              instancePath: instancePath + '/exclusionReasons',
                              schemaPath: '#/properties/exclusionReasons/type',
                              keyword: 'type',
                              params: { type: 'object' },
                              message: 'must be object',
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
                      if (data.files !== undefined) {
                        const _errs27 = errors;
                        if (typeof data.files !== 'string') {
                          validate10.errors = [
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
                        var valid0 = _errs27 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.finished !== undefined) {
                          const _errs29 = errors;
                          if (typeof data.finished !== 'boolean') {
                            validate10.errors = [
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
                          var valid0 = _errs29 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.jobId !== undefined) {
                            let data13 = data.jobId;
                            const _errs31 = errors;
                            if (typeof data13 !== 'string' && data13 !== null) {
                              validate10.errors = [
                                {
                                  instancePath: instancePath + '/jobId',
                                  schemaPath: '#/properties/jobId/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema11.properties.jobId.type,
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
                            if (data.nodes !== undefined) {
                              let data14 = data.nodes;
                              const _errs33 = errors;
                              if (errors === _errs33) {
                                if (Array.isArray(data14)) {
                                  var valid5 = true;
                                  const len1 = data14.length;
                                  for (let i1 = 0; i1 < len1; i1++) {
                                    const _errs35 = errors;
                                    if (
                                      !validate11(data14[i1], {
                                        instancePath:
                                          instancePath + '/nodes/' + i1,
                                        parentData: data14,
                                        parentDataProperty: i1,
                                        rootData,
                                      })
                                    ) {
                                      vErrors =
                                        vErrors === null
                                          ? validate11.errors
                                          : vErrors.concat(validate11.errors);
                                      errors = vErrors.length;
                                    }
                                    var valid5 = _errs35 === errors;
                                    if (!valid5) {
                                      break;
                                    }
                                  }
                                } else {
                                  validate10.errors = [
                                    {
                                      instancePath: instancePath + '/nodes',
                                      schemaPath: '#/properties/nodes/type',
                                      keyword: 'type',
                                      params: { type: 'array' },
                                      message: 'must be array',
                                    },
                                  ];
                                  return false;
                                }
                              }
                              var valid0 = _errs33 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.observedExcludedBytes !== undefined) {
                                const _errs36 = errors;
                                if (
                                  typeof data.observedExcludedBytes !== 'string'
                                ) {
                                  validate10.errors = [
                                    {
                                      instancePath:
                                        instancePath + '/observedExcludedBytes',
                                      schemaPath:
                                        '#/properties/observedExcludedBytes/type',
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
                                if (data.partial !== undefined) {
                                  const _errs38 = errors;
                                  if (typeof data.partial !== 'boolean') {
                                    validate10.errors = [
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
                                  var valid0 = _errs38 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.state !== undefined) {
                                    const _errs40 = errors;
                                    if (typeof data.state !== 'string') {
                                      validate10.errors = [
                                        {
                                          instancePath: instancePath + '/state',
                                          schemaPath: '#/properties/state/type',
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
      validate10.errors = [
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
  validate10.errors = vErrors;
  return errors === 0;
}
export const validateUsageFiles = validate13;
const schema15 = {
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
    BrowseEntry: {
      type: 'object',
      properties: {
        bytes: { type: ['string', 'null'] },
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
    UsageFileView: {
      type: 'object',
      properties: {
        accessed: { type: ['integer', 'null'], format: 'int64' },
        category: { type: 'string' },
        entry: { $ref: '#/definitions/BrowseEntry' },
        parentPath: { $ref: '#/definitions/BrowsePath' },
        usage: { type: 'string' },
      },
      additionalProperties: false,
      required: ['entry', 'parentPath', 'usage', 'category'],
    },
  },
};
const schema16 = {
  type: 'object',
  properties: {
    accessed: { type: ['integer', 'null'], format: 'int64' },
    category: { type: 'string' },
    entry: { $ref: '#/definitions/BrowseEntry' },
    parentPath: { $ref: '#/definitions/BrowsePath' },
    usage: { type: 'string' },
  },
  additionalProperties: false,
  required: ['entry', 'parentPath', 'usage', 'category'],
};
const schema18 = {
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
const schema17 = {
  type: 'object',
  properties: {
    bytes: { type: ['string', 'null'] },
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
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.kind === undefined && (missing0 = 'kind'))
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
          if (!func2.call(schema17.properties, key0)) {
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
          if (data.bytes !== undefined) {
            let data0 = data.bytes;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate15.errors = [
                {
                  instancePath: instancePath + '/bytes',
                  schemaPath: '#/properties/bytes/type',
                  keyword: 'type',
                  params: { type: schema17.properties.bytes.type },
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
            if (data.created !== undefined) {
              let data1 = data.created;
              const _errs4 = errors;
              if (
                !(typeof data1 == 'number' && !(data1 % 1) && !isNaN(data1)) &&
                data1 !== null
              ) {
                validate15.errors = [
                  {
                    instancePath: instancePath + '/created',
                    schemaPath: '#/properties/created/type',
                    keyword: 'type',
                    params: { type: schema17.properties.created.type },
                    message: 'must be integer,null',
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
                if (typeof data2 !== 'string' && data2 !== null) {
                  validate15.errors = [
                    {
                      instancePath: instancePath + '/error',
                      schemaPath: '#/properties/error/type',
                      keyword: 'type',
                      params: { type: schema17.properties.error.type },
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
                if (data.id !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.id !== 'string') {
                    validate15.errors = [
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
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.kind !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.kind !== 'string') {
                      validate15.errors = [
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
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.modified !== undefined) {
                      let data5 = data.modified;
                      const _errs12 = errors;
                      if (
                        !(
                          typeof data5 == 'number' &&
                          !(data5 % 1) &&
                          !isNaN(data5)
                        ) &&
                        data5 !== null
                      ) {
                        validate15.errors = [
                          {
                            instancePath: instancePath + '/modified',
                            schemaPath: '#/properties/modified/type',
                            keyword: 'type',
                            params: { type: schema17.properties.modified.type },
                            message: 'must be integer,null',
                          },
                        ];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.name !== undefined) {
                        const _errs14 = errors;
                        if (typeof data.name !== 'string') {
                          validate15.errors = [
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
                        if (data.path !== undefined) {
                          let data7 = data.path;
                          const _errs16 = errors;
                          const _errs18 = errors;
                          let valid2 = false;
                          let passing0 = null;
                          const _errs19 = errors;
                          if (errors === _errs19) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing1;
                              if (
                                data7.Unix === undefined &&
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
                                const _errs21 = errors;
                                for (const key1 in data7) {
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
                                if (_errs21 === errors) {
                                  if (data7.Unix !== undefined) {
                                    let data8 = data7.Unix;
                                    const _errs22 = errors;
                                    if (errors === _errs22) {
                                      if (Array.isArray(data8)) {
                                        var valid4 = true;
                                        const len0 = data8.length;
                                        for (let i0 = 0; i0 < len0; i0++) {
                                          let data9 = data8[i0];
                                          const _errs24 = errors;
                                          if (!(
                                            typeof data9 == 'number' &&
                                            !(data9 % 1) &&
                                            !isNaN(data9)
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
                                          if (errors === _errs24) {
                                            if (typeof data9 == 'number') {
                                              if (data9 > 255 || isNaN(data9)) {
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
                                                if (data9 < 0 || isNaN(data9)) {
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
                                          var valid4 = _errs24 === errors;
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
                          var _valid0 = _errs19 === errors;
                          if (_valid0) {
                            valid2 = true;
                            passing0 = 0;
                          }
                          const _errs26 = errors;
                          if (errors === _errs26) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing2;
                              if (
                                data7.Windows === undefined &&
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
                                const _errs28 = errors;
                                for (const key2 in data7) {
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
                                if (_errs28 === errors) {
                                  if (data7.Windows !== undefined) {
                                    let data10 = data7.Windows;
                                    const _errs29 = errors;
                                    if (errors === _errs29) {
                                      if (Array.isArray(data10)) {
                                        var valid6 = true;
                                        const len1 = data10.length;
                                        for (let i1 = 0; i1 < len1; i1++) {
                                          let data11 = data10[i1];
                                          const _errs31 = errors;
                                          if (!(
                                            typeof data11 == 'number' &&
                                            !(data11 % 1) &&
                                            !isNaN(data11)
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
                                          if (errors === _errs31) {
                                            if (typeof data11 == 'number') {
                                              if (
                                                data11 > 65535 ||
                                                isNaN(data11)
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
                                                  data11 < 0 ||
                                                  isNaN(data11)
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
                                          var valid6 = _errs31 === errors;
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
                          var _valid0 = _errs26 === errors;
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
                            validate15.errors = vErrors;
                            return false;
                          } else {
                            errors = _errs18;
                            if (vErrors !== null) {
                              if (_errs18) {
                                vErrors.length = _errs18;
                              } else {
                                vErrors = null;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.permissions !== undefined) {
                            let data12 = data.permissions;
                            const _errs33 = errors;
                            if (typeof data12 !== 'string' && data12 !== null) {
                              validate15.errors = [
                                {
                                  instancePath: instancePath + '/permissions',
                                  schemaPath: '#/properties/permissions/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema17.properties.permissions.type,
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
                          if (valid0) {
                            if (data.readOnly !== undefined) {
                              let data13 = data.readOnly;
                              const _errs35 = errors;
                              if (
                                typeof data13 !== 'boolean' &&
                                data13 !== null
                              ) {
                                validate15.errors = [
                                  {
                                    instancePath: instancePath + '/readOnly',
                                    schemaPath: '#/properties/readOnly/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema17.properties.readOnly.type,
                                    },
                                    message: 'must be boolean,null',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs35 === errors;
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
function validate14(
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
        validate14.errors = [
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
            key0 === 'category' ||
            key0 === 'entry' ||
            key0 === 'parentPath' ||
            key0 === 'usage'
          )) {
            validate14.errors = [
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
              validate14.errors = [
                {
                  instancePath: instancePath + '/accessed',
                  schemaPath: '#/properties/accessed/type',
                  keyword: 'type',
                  params: { type: schema16.properties.accessed.type },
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
            if (data.category !== undefined) {
              const _errs4 = errors;
              if (typeof data.category !== 'string') {
                validate14.errors = [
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
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.entry !== undefined) {
                const _errs6 = errors;
                if (
                  !validate15(data.entry, {
                    instancePath: instancePath + '/entry',
                    parentData: data,
                    parentDataProperty: 'entry',
                    rootData,
                  })
                ) {
                  vErrors =
                    vErrors === null
                      ? validate15.errors
                      : vErrors.concat(validate15.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.parentPath !== undefined) {
                  let data3 = data.parentPath;
                  const _errs7 = errors;
                  const _errs9 = errors;
                  let valid2 = false;
                  let passing0 = null;
                  const _errs10 = errors;
                  if (errors === _errs10) {
                    if (
                      data3 &&
                      typeof data3 == 'object' &&
                      !Array.isArray(data3)
                    ) {
                      let missing1;
                      if (data3.Unix === undefined && (missing1 = 'Unix')) {
                        const err0 = {
                          instancePath: instancePath + '/parentPath',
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
                        const _errs12 = errors;
                        for (const key1 in data3) {
                          if (!(key1 === 'Unix')) {
                            const err1 = {
                              instancePath: instancePath + '/parentPath',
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
                        if (_errs12 === errors) {
                          if (data3.Unix !== undefined) {
                            let data4 = data3.Unix;
                            const _errs13 = errors;
                            if (errors === _errs13) {
                              if (Array.isArray(data4)) {
                                var valid4 = true;
                                const len0 = data4.length;
                                for (let i0 = 0; i0 < len0; i0++) {
                                  let data5 = data4[i0];
                                  const _errs15 = errors;
                                  if (!(
                                    typeof data5 == 'number' &&
                                    !(data5 % 1) &&
                                    !isNaN(data5)
                                  )) {
                                    const err2 = {
                                      instancePath:
                                        instancePath + '/parentPath/Unix/' + i0,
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
                                  if (errors === _errs15) {
                                    if (typeof data5 == 'number') {
                                      if (data5 > 255 || isNaN(data5)) {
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
                                        if (data5 < 0 || isNaN(data5)) {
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
                                  var valid4 = _errs15 === errors;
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
                  var _valid0 = _errs10 === errors;
                  if (_valid0) {
                    valid2 = true;
                    passing0 = 0;
                  }
                  const _errs17 = errors;
                  if (errors === _errs17) {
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
                          instancePath: instancePath + '/parentPath',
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
                        const _errs19 = errors;
                        for (const key2 in data3) {
                          if (!(key2 === 'Windows')) {
                            const err8 = {
                              instancePath: instancePath + '/parentPath',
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
                        if (_errs19 === errors) {
                          if (data3.Windows !== undefined) {
                            let data6 = data3.Windows;
                            const _errs20 = errors;
                            if (errors === _errs20) {
                              if (Array.isArray(data6)) {
                                var valid6 = true;
                                const len1 = data6.length;
                                for (let i1 = 0; i1 < len1; i1++) {
                                  let data7 = data6[i1];
                                  const _errs22 = errors;
                                  if (!(
                                    typeof data7 == 'number' &&
                                    !(data7 % 1) &&
                                    !isNaN(data7)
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
                                  if (errors === _errs22) {
                                    if (typeof data7 == 'number') {
                                      if (data7 > 65535 || isNaN(data7)) {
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
                                        if (data7 < 0 || isNaN(data7)) {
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
                                  var valid6 = _errs22 === errors;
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
                  var _valid0 = _errs17 === errors;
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
                    validate14.errors = vErrors;
                    return false;
                  } else {
                    errors = _errs9;
                    if (vErrors !== null) {
                      if (_errs9) {
                        vErrors.length = _errs9;
                      } else {
                        vErrors = null;
                      }
                    }
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.usage !== undefined) {
                    const _errs24 = errors;
                    if (typeof data.usage !== 'string') {
                      validate14.errors = [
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
                    var valid0 = _errs24 === errors;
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
      validate14.errors = [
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
  validate14.errors = vErrors;
  return errors === 0;
}
function validate13(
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
        validate13.errors = [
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
                    !validate14(data0[i0], {
                      instancePath: instancePath + '/items/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate14.errors
                        : vErrors.concat(validate14.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate13.errors = [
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
                validate13.errors = [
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
                  validate13.errors = [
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
                      validate13.errors = [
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
                    validate13.errors = [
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
                      validate13.errors = [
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
                          validate13.errors = [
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
export const validateUsageHistory = validate18;
const schema20 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'UsageHistory',
  type: 'object',
  properties: {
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
    UsageHistoryEntry: {
      type: 'object',
      properties: {
        bytes: { type: 'string' },
        excluded: { type: 'string' },
        files: { type: 'string' },
        finishedAt: { type: ['integer', 'null'], format: 'int64' },
        id: { type: 'string' },
        label: { type: 'string' },
        partial: { type: 'boolean' },
        root: { $ref: '#/definitions/BrowsePath' },
        startedAt: { type: 'integer', format: 'int64' },
        state: { type: 'string' },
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
const schema21 = {
  type: 'object',
  properties: {
    bytes: { type: 'string' },
    excluded: { type: 'string' },
    files: { type: 'string' },
    finishedAt: { type: ['integer', 'null'], format: 'int64' },
    id: { type: 'string' },
    label: { type: 'string' },
    partial: { type: 'boolean' },
    root: { $ref: '#/definitions/BrowsePath' },
    startedAt: { type: 'integer', format: 'int64' },
    state: { type: 'string' },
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
const schema22 = {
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
          if (!func2.call(schema21.properties, key0)) {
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
            if (data.excluded !== undefined) {
              const _errs4 = errors;
              if (typeof data.excluded !== 'string') {
                validate19.errors = [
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
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.files !== undefined) {
                const _errs6 = errors;
                if (typeof data.files !== 'string') {
                  validate19.errors = [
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
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.finishedAt !== undefined) {
                  let data3 = data.finishedAt;
                  const _errs8 = errors;
                  if (
                    !(
                      typeof data3 == 'number' &&
                      !(data3 % 1) &&
                      !isNaN(data3)
                    ) &&
                    data3 !== null
                  ) {
                    validate19.errors = [
                      {
                        instancePath: instancePath + '/finishedAt',
                        schemaPath: '#/properties/finishedAt/type',
                        keyword: 'type',
                        params: { type: schema21.properties.finishedAt.type },
                        message: 'must be integer,null',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.id !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.id !== 'string') {
                      validate19.errors = [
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
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.label !== undefined) {
                      const _errs12 = errors;
                      if (typeof data.label !== 'string') {
                        validate19.errors = [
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
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.partial !== undefined) {
                        const _errs14 = errors;
                        if (typeof data.partial !== 'boolean') {
                          validate19.errors = [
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
                        var valid0 = _errs14 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.root !== undefined) {
                          let data7 = data.root;
                          const _errs16 = errors;
                          const _errs18 = errors;
                          let valid2 = false;
                          let passing0 = null;
                          const _errs19 = errors;
                          if (errors === _errs19) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing1;
                              if (
                                data7.Unix === undefined &&
                                (missing1 = 'Unix')
                              ) {
                                const err0 = {
                                  instancePath: instancePath + '/root',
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
                                const _errs21 = errors;
                                for (const key1 in data7) {
                                  if (!(key1 === 'Unix')) {
                                    const err1 = {
                                      instancePath: instancePath + '/root',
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
                                if (_errs21 === errors) {
                                  if (data7.Unix !== undefined) {
                                    let data8 = data7.Unix;
                                    const _errs22 = errors;
                                    if (errors === _errs22) {
                                      if (Array.isArray(data8)) {
                                        var valid4 = true;
                                        const len0 = data8.length;
                                        for (let i0 = 0; i0 < len0; i0++) {
                                          let data9 = data8[i0];
                                          const _errs24 = errors;
                                          if (!(
                                            typeof data9 == 'number' &&
                                            !(data9 % 1) &&
                                            !isNaN(data9)
                                          )) {
                                            const err2 = {
                                              instancePath:
                                                instancePath +
                                                '/root/Unix/' +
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
                                          if (errors === _errs24) {
                                            if (typeof data9 == 'number') {
                                              if (data9 > 255 || isNaN(data9)) {
                                                const err3 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/root/Unix/' +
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
                                                if (data9 < 0 || isNaN(data9)) {
                                                  const err4 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/root/Unix/' +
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
                                          var valid4 = _errs24 === errors;
                                          if (!valid4) {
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
                          var _valid0 = _errs19 === errors;
                          if (_valid0) {
                            valid2 = true;
                            passing0 = 0;
                          }
                          const _errs26 = errors;
                          if (errors === _errs26) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing2;
                              if (
                                data7.Windows === undefined &&
                                (missing2 = 'Windows')
                              ) {
                                const err7 = {
                                  instancePath: instancePath + '/root',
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
                                const _errs28 = errors;
                                for (const key2 in data7) {
                                  if (!(key2 === 'Windows')) {
                                    const err8 = {
                                      instancePath: instancePath + '/root',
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
                                if (_errs28 === errors) {
                                  if (data7.Windows !== undefined) {
                                    let data10 = data7.Windows;
                                    const _errs29 = errors;
                                    if (errors === _errs29) {
                                      if (Array.isArray(data10)) {
                                        var valid6 = true;
                                        const len1 = data10.length;
                                        for (let i1 = 0; i1 < len1; i1++) {
                                          let data11 = data10[i1];
                                          const _errs31 = errors;
                                          if (!(
                                            typeof data11 == 'number' &&
                                            !(data11 % 1) &&
                                            !isNaN(data11)
                                          )) {
                                            const err9 = {
                                              instancePath:
                                                instancePath +
                                                '/root/Windows/' +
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
                                          if (errors === _errs31) {
                                            if (typeof data11 == 'number') {
                                              if (
                                                data11 > 65535 ||
                                                isNaN(data11)
                                              ) {
                                                const err10 = {
                                                  instancePath:
                                                    instancePath +
                                                    '/root/Windows/' +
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
                                                  data11 < 0 ||
                                                  isNaN(data11)
                                                ) {
                                                  const err11 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/root/Windows/' +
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
                                          var valid6 = _errs31 === errors;
                                          if (!valid6) {
                                            break;
                                          }
                                        }
                                      } else {
                                        const err12 = {
                                          instancePath:
                                            instancePath + '/root/Windows',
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
                          var _valid0 = _errs26 === errors;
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
                              instancePath: instancePath + '/root',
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
                            errors = _errs18;
                            if (vErrors !== null) {
                              if (_errs18) {
                                vErrors.length = _errs18;
                              } else {
                                vErrors = null;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.startedAt !== undefined) {
                            let data12 = data.startedAt;
                            const _errs33 = errors;
                            if (!(
                              typeof data12 == 'number' &&
                              !(data12 % 1) &&
                              !isNaN(data12)
                            )) {
                              validate19.errors = [
                                {
                                  instancePath: instancePath + '/startedAt',
                                  schemaPath: '#/properties/startedAt/type',
                                  keyword: 'type',
                                  params: { type: 'integer' },
                                  message: 'must be integer',
                                },
                              ];
                              return false;
                            }
                            var valid0 = _errs33 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.state !== undefined) {
                              const _errs35 = errors;
                              if (typeof data.state !== 'string') {
                                validate19.errors = [
                                  {
                                    instancePath: instancePath + '/state',
                                    schemaPath: '#/properties/state/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs35 === errors;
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
      if (data.scans === undefined && (missing0 = 'scans')) {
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
          if (!(key0 === 'scans')) {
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
          if (data.scans !== undefined) {
            let data0 = data.scans;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                var valid1 = true;
                const len0 = data0.length;
                for (let i0 = 0; i0 < len0; i0++) {
                  const _errs4 = errors;
                  if (
                    !validate19(data0[i0], {
                      instancePath: instancePath + '/scans/' + i0,
                      parentData: data0,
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
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate18.errors = [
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
export const validateBrowse = validate21;
const schema23 = {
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
    BrowseEntry: {
      type: 'object',
      properties: {
        bytes: { type: ['string', 'null'] },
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
  },
};
const schema25 = {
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
const schema24 = {
  type: 'object',
  properties: {
    bytes: { type: ['string', 'null'] },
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
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.kind === undefined && (missing0 = 'kind'))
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
          if (!func2.call(schema24.properties, key0)) {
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
          if (data.bytes !== undefined) {
            let data0 = data.bytes;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate22.errors = [
                {
                  instancePath: instancePath + '/bytes',
                  schemaPath: '#/properties/bytes/type',
                  keyword: 'type',
                  params: { type: schema24.properties.bytes.type },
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
            if (data.created !== undefined) {
              let data1 = data.created;
              const _errs4 = errors;
              if (
                !(typeof data1 == 'number' && !(data1 % 1) && !isNaN(data1)) &&
                data1 !== null
              ) {
                validate22.errors = [
                  {
                    instancePath: instancePath + '/created',
                    schemaPath: '#/properties/created/type',
                    keyword: 'type',
                    params: { type: schema24.properties.created.type },
                    message: 'must be integer,null',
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
                if (typeof data2 !== 'string' && data2 !== null) {
                  validate22.errors = [
                    {
                      instancePath: instancePath + '/error',
                      schemaPath: '#/properties/error/type',
                      keyword: 'type',
                      params: { type: schema24.properties.error.type },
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
                if (data.id !== undefined) {
                  const _errs8 = errors;
                  if (typeof data.id !== 'string') {
                    validate22.errors = [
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
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.kind !== undefined) {
                    const _errs10 = errors;
                    if (typeof data.kind !== 'string') {
                      validate22.errors = [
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
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.modified !== undefined) {
                      let data5 = data.modified;
                      const _errs12 = errors;
                      if (
                        !(
                          typeof data5 == 'number' &&
                          !(data5 % 1) &&
                          !isNaN(data5)
                        ) &&
                        data5 !== null
                      ) {
                        validate22.errors = [
                          {
                            instancePath: instancePath + '/modified',
                            schemaPath: '#/properties/modified/type',
                            keyword: 'type',
                            params: { type: schema24.properties.modified.type },
                            message: 'must be integer,null',
                          },
                        ];
                        return false;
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
                        if (data.path !== undefined) {
                          let data7 = data.path;
                          const _errs16 = errors;
                          const _errs18 = errors;
                          let valid2 = false;
                          let passing0 = null;
                          const _errs19 = errors;
                          if (errors === _errs19) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing1;
                              if (
                                data7.Unix === undefined &&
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
                                const _errs21 = errors;
                                for (const key1 in data7) {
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
                                if (_errs21 === errors) {
                                  if (data7.Unix !== undefined) {
                                    let data8 = data7.Unix;
                                    const _errs22 = errors;
                                    if (errors === _errs22) {
                                      if (Array.isArray(data8)) {
                                        var valid4 = true;
                                        const len0 = data8.length;
                                        for (let i0 = 0; i0 < len0; i0++) {
                                          let data9 = data8[i0];
                                          const _errs24 = errors;
                                          if (!(
                                            typeof data9 == 'number' &&
                                            !(data9 % 1) &&
                                            !isNaN(data9)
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
                                          if (errors === _errs24) {
                                            if (typeof data9 == 'number') {
                                              if (data9 > 255 || isNaN(data9)) {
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
                                                if (data9 < 0 || isNaN(data9)) {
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
                                          var valid4 = _errs24 === errors;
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
                          var _valid0 = _errs19 === errors;
                          if (_valid0) {
                            valid2 = true;
                            passing0 = 0;
                          }
                          const _errs26 = errors;
                          if (errors === _errs26) {
                            if (
                              data7 &&
                              typeof data7 == 'object' &&
                              !Array.isArray(data7)
                            ) {
                              let missing2;
                              if (
                                data7.Windows === undefined &&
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
                                const _errs28 = errors;
                                for (const key2 in data7) {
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
                                if (_errs28 === errors) {
                                  if (data7.Windows !== undefined) {
                                    let data10 = data7.Windows;
                                    const _errs29 = errors;
                                    if (errors === _errs29) {
                                      if (Array.isArray(data10)) {
                                        var valid6 = true;
                                        const len1 = data10.length;
                                        for (let i1 = 0; i1 < len1; i1++) {
                                          let data11 = data10[i1];
                                          const _errs31 = errors;
                                          if (!(
                                            typeof data11 == 'number' &&
                                            !(data11 % 1) &&
                                            !isNaN(data11)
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
                                          if (errors === _errs31) {
                                            if (typeof data11 == 'number') {
                                              if (
                                                data11 > 65535 ||
                                                isNaN(data11)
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
                                                  data11 < 0 ||
                                                  isNaN(data11)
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
                                          var valid6 = _errs31 === errors;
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
                          var _valid0 = _errs26 === errors;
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
                            validate22.errors = vErrors;
                            return false;
                          } else {
                            errors = _errs18;
                            if (vErrors !== null) {
                              if (_errs18) {
                                vErrors.length = _errs18;
                              } else {
                                vErrors = null;
                              }
                            }
                          }
                          var valid0 = _errs16 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.permissions !== undefined) {
                            let data12 = data.permissions;
                            const _errs33 = errors;
                            if (typeof data12 !== 'string' && data12 !== null) {
                              validate22.errors = [
                                {
                                  instancePath: instancePath + '/permissions',
                                  schemaPath: '#/properties/permissions/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema24.properties.permissions.type,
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
                          if (valid0) {
                            if (data.readOnly !== undefined) {
                              let data13 = data.readOnly;
                              const _errs35 = errors;
                              if (
                                typeof data13 !== 'boolean' &&
                                data13 !== null
                              ) {
                                validate22.errors = [
                                  {
                                    instancePath: instancePath + '/readOnly',
                                    schemaPath: '#/properties/readOnly/type',
                                    keyword: 'type',
                                    params: {
                                      type: schema24.properties.readOnly.type,
                                    },
                                    message: 'must be boolean,null',
                                  },
                                ];
                                return false;
                              }
                              var valid0 = _errs35 === errors;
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
        (data.snapshot === undefined && (missing0 = 'snapshot')) ||
        (data.location === undefined && (missing0 = 'location')) ||
        (data.path === undefined && (missing0 = 'path')) ||
        (data.entries === undefined && (missing0 = 'entries')) ||
        (data.offset === undefined && (missing0 = 'offset')) ||
        (data.total === undefined && (missing0 = 'total')) ||
        (data.partial === undefined && (missing0 = 'partial')) ||
        (data.errors === undefined && (missing0 = 'errors'))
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
          if (!func2.call(schema23.properties, key0)) {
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
                    !validate22(data0[i0], {
                      instancePath: instancePath + '/entries/' + i0,
                      parentData: data0,
                      parentDataProperty: i0,
                      rootData,
                    })
                  ) {
                    vErrors =
                      vErrors === null
                        ? validate22.errors
                        : vErrors.concat(validate22.errors);
                    errors = vErrors.length;
                  }
                  var valid1 = _errs4 === errors;
                  if (!valid1) {
                    break;
                  }
                }
              } else {
                validate21.errors = [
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
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.location !== undefined) {
                const _errs7 = errors;
                if (typeof data.location !== 'string') {
                  validate21.errors = [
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
                    validate21.errors = [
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
                        validate21.errors = [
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
                      validate21.errors = vErrors;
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
                        validate21.errors = [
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
                          validate21.errors = vErrors;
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
                        if (data.snapshot !== undefined) {
                          const _errs51 = errors;
                          if (typeof data.snapshot !== 'string') {
                            validate21.errors = [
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
                          var valid0 = _errs51 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.total !== undefined) {
                            let data17 = data.total;
                            const _errs53 = errors;
                            if (!(
                              typeof data17 == 'number' &&
                              !(data17 % 1) &&
                              !isNaN(data17)
                            )) {
                              validate21.errors = [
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
                            if (errors === _errs53) {
                              if (typeof data17 == 'number') {
                                if (data17 < 0 || isNaN(data17)) {
                                  validate21.errors = [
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
                            var valid0 = _errs53 === errors;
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
export const validateVolumes = validate24;
const schema28 = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'ShellVolumes',
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    labels: { type: 'array', items: { type: 'string' } },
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
    VolumeView: {
      type: 'object',
      properties: {
        available: { type: ['string', 'null'] },
        capacityError: { type: 'boolean' },
        filesystem: { type: ['string', 'null'] },
        kind: { type: 'string' },
        label: { type: 'string' },
        mount: { $ref: '#/definitions/BrowsePath' },
        total: { type: ['string', 'null'] },
        used: { type: ['string', 'null'] },
      },
      additionalProperties: false,
      required: ['label', 'mount', 'kind', 'capacityError'],
    },
  },
};
const schema29 = {
  type: 'object',
  properties: {
    available: { type: ['string', 'null'] },
    capacityError: { type: 'boolean' },
    filesystem: { type: ['string', 'null'] },
    kind: { type: 'string' },
    label: { type: 'string' },
    mount: { $ref: '#/definitions/BrowsePath' },
    total: { type: ['string', 'null'] },
    used: { type: ['string', 'null'] },
  },
  additionalProperties: false,
  required: ['label', 'mount', 'kind', 'capacityError'],
};
const schema30 = {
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
        (data.label === undefined && (missing0 = 'label')) ||
        (data.mount === undefined && (missing0 = 'mount')) ||
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.capacityError === undefined && (missing0 = 'capacityError'))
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
            key0 === 'available' ||
            key0 === 'capacityError' ||
            key0 === 'filesystem' ||
            key0 === 'kind' ||
            key0 === 'label' ||
            key0 === 'mount' ||
            key0 === 'total' ||
            key0 === 'used'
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
          if (data.available !== undefined) {
            let data0 = data.available;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate25.errors = [
                {
                  instancePath: instancePath + '/available',
                  schemaPath: '#/properties/available/type',
                  keyword: 'type',
                  params: { type: schema29.properties.available.type },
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
                validate25.errors = [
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
                  validate25.errors = [
                    {
                      instancePath: instancePath + '/filesystem',
                      schemaPath: '#/properties/filesystem/type',
                      keyword: 'type',
                      params: { type: schema29.properties.filesystem.type },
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
                    validate25.errors = [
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
                      validate25.errors = [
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
                        validate25.errors = vErrors;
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
                      if (data.total !== undefined) {
                        let data10 = data.total;
                        const _errs29 = errors;
                        if (typeof data10 !== 'string' && data10 !== null) {
                          validate25.errors = [
                            {
                              instancePath: instancePath + '/total',
                              schemaPath: '#/properties/total/type',
                              keyword: 'type',
                              params: { type: schema29.properties.total.type },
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
                        if (data.used !== undefined) {
                          let data11 = data.used;
                          const _errs31 = errors;
                          if (typeof data11 !== 'string' && data11 !== null) {
                            validate25.errors = [
                              {
                                instancePath: instancePath + '/used',
                                schemaPath: '#/properties/used/type',
                                keyword: 'type',
                                params: { type: schema29.properties.used.type },
                                message: 'must be string,null',
                              },
                            ];
                            return false;
                          }
                          var valid0 = _errs31 === errors;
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
function validate24(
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
        validate24.errors = [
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
            key0 === 'unavailableCount' ||
            key0 === 'volumes'
          )) {
            validate24.errors = [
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
              validate24.errors = [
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
                      validate24.errors = [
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
                  validate24.errors = [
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
              if (data.unavailableCount !== undefined) {
                let data3 = data.unavailableCount;
                const _errs8 = errors;
                if (!(
                  typeof data3 == 'number' &&
                  !(data3 % 1) &&
                  !isNaN(data3)
                )) {
                  validate24.errors = [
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
                if (errors === _errs8) {
                  if (typeof data3 == 'number') {
                    if (data3 < 0 || isNaN(data3)) {
                      validate24.errors = [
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
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.volumes !== undefined) {
                  let data4 = data.volumes;
                  const _errs10 = errors;
                  if (errors === _errs10) {
                    if (Array.isArray(data4)) {
                      var valid2 = true;
                      const len1 = data4.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        const _errs12 = errors;
                        if (
                          !validate25(data4[i1], {
                            instancePath: instancePath + '/volumes/' + i1,
                            parentData: data4,
                            parentDataProperty: i1,
                            rootData,
                          })
                        ) {
                          vErrors =
                            vErrors === null
                              ? validate25.errors
                              : vErrors.concat(validate25.errors);
                          errors = vErrors.length;
                        }
                        var valid2 = _errs12 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    } else {
                      validate24.errors = [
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
                  var valid0 = _errs10 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate24.errors = [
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
  validate24.errors = vErrors;
  return errors === 0;
}
export const validateShell = validate27;
const schema31 = {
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
          if (!func2.call(schema31.properties, key0)) {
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
          if (data.activeTab !== undefined) {
            let data0 = data.activeTab;
            const _errs2 = errors;
            if (!(typeof data0 == 'number' && !(data0 % 1) && !isNaN(data0))) {
              validate27.errors = [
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
                  validate27.errors = [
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
                validate27.errors = [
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
                    validate27.errors = [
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
                  validate27.errors = [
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
                    validate27.errors = [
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
                      validate27.errors = [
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
                          validate27.errors = [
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
                            validate27.errors = [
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
                        validate27.errors = [
                          {
                            instancePath: instancePath + '/sessionData',
                            schemaPath: '#/properties/sessionData/type',
                            keyword: 'type',
                            params: {
                              type: schema31.properties.sessionData.type,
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
                          validate27.errors = [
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
                            validate27.errors = [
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
                                validate27.errors = [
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
                                  validate27.errors = [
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
                                    validate27.errors = [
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
                                validate27.errors = [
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
                                validate27.errors = [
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
                                    validate27.errors = [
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
                                      validate27.errors = [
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
                                  validate27.errors = [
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
                                      validate27.errors = [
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
                                    validate27.errors = [
                                      {
                                        instancePath: instancePath + '/x',
                                        schemaPath: '#/properties/x/type',
                                        keyword: 'type',
                                        params: {
                                          type: schema31.properties.x.type,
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
                                      validate27.errors = [
                                        {
                                          instancePath: instancePath + '/y',
                                          schemaPath: '#/properties/y/type',
                                          keyword: 'type',
                                          params: {
                                            type: schema31.properties.y.type,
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
export const validateStatus = validate28;
const schema32 = {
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
function validate28(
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
        validate28.errors = [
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
            validate28.errors = [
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
              validate28.errors = [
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
                validate28.errors = [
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
                  validate28.errors = [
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
                      validate28.errors = [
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
                        validate28.errors = [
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
                    validate28.errors = [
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
                      validate28.errors = [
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
                          validate28.errors = [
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
                            validate28.errors = [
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
                        validate28.errors = [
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
                            validate28.errors = [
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
                              validate28.errors = [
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
      validate28.errors = [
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
  validate28.errors = vErrors;
  return errors === 0;
}
export const validateError = validate29;
const schema33 = {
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
      enum: ['InvalidRequest', 'Forbidden', 'Busy', 'Cancelled', 'Internal'],
    },
  },
};
const schema34 = {
  type: 'string',
  enum: ['InvalidRequest', 'Forbidden', 'Busy', 'Cancelled', 'Internal'],
};
function validate29(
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
        validate29.errors = [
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
            validate29.errors = [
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
              validate29.errors = [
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
              data0 === 'Internal'
            )) {
              validate29.errors = [
                {
                  instancePath: instancePath + '/code',
                  schemaPath: '#/definitions/ErrorCode/enum',
                  keyword: 'enum',
                  params: { allowedValues: schema34.enum },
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
                validate29.errors = [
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
                  validate29.errors = [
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
      validate29.errors = [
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
  validate29.errors = vErrors;
  return errors === 0;
}
export const validateTaskManager = validate30;
const schema35 = {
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
const schema36 = {
  type: 'object',
  properties: {
    job: { $ref: '#/definitions/JobView' },
    removed: { type: 'boolean' },
    sequence: { type: 'string' },
  },
  additionalProperties: false,
  required: ['removed', 'sequence', 'job'],
};
const schema37 = {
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
const schema38 = {
  type: 'string',
  enum: [
    'Cancelled',
    'Transient',
    'Permanent',
    'WorkerPanicked',
    'DependencyFailed',
  ],
};
const schema39 = {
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
const schema40 = {
  type: 'string',
  enum: ['Background', 'Normal', 'High', 'Interactive'],
};
const schema41 = {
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
function validate32(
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
        validate32.errors = [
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
          if (!func2.call(schema37.properties, key0)) {
            validate32.errors = [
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
              validate32.errors = [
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
                  validate32.errors = [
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
                    validate32.errors = [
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
                validate32.errors = [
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
                    params: { allowedValues: schema38.enum },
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
                  validate32.errors = vErrors;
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
                    validate32.errors = [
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
                      validate32.errors = [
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
                      validate32.errors = [
                        {
                          instancePath: instancePath + '/kind',
                          schemaPath: '#/definitions/JobKind/enum',
                          keyword: 'enum',
                          params: { allowedValues: schema39.enum },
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
                        validate32.errors = [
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
                          validate32.errors = [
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
                          validate32.errors = [
                            {
                              instancePath: instancePath + '/priority',
                              schemaPath: '#/definitions/JobPriority/enum',
                              keyword: 'enum',
                              params: { allowedValues: schema40.enum },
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
                            validate32.errors = [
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
                            validate32.errors = [
                              {
                                instancePath: instancePath + '/state',
                                schemaPath: '#/definitions/JobState/enum',
                                keyword: 'enum',
                                params: { allowedValues: schema41.enum },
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
                              validate32.errors = [
                                {
                                  instancePath: instancePath + '/total',
                                  schemaPath: '#/properties/total/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema37.properties.total.type,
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
      validate32.errors = [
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
  validate32.errors = vErrors;
  return errors === 0;
}
function validate31(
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
          if (!(key0 === 'job' || key0 === 'removed' || key0 === 'sequence')) {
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
          if (data.job !== undefined) {
            const _errs2 = errors;
            if (
              !validate32(data.job, {
                instancePath: instancePath + '/job',
                parentData: data,
                parentDataProperty: 'job',
                rootData,
              })
            ) {
              vErrors =
                vErrors === null
                  ? validate32.errors
                  : vErrors.concat(validate32.errors);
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
                validate31.errors = [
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
                  validate31.errors = [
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
function validate30(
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
          if (!(
            key0 === 'events' ||
            key0 === 'jobs' ||
            key0 === 'latestSequence' ||
            key0 === 'resyncRequired' ||
            key0 === 'version'
          )) {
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
                    !validate31(data0[i0], {
                      instancePath: instancePath + '/events/' + i0,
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
                      !validate32(data2[i1], {
                        instancePath: instancePath + '/jobs/' + i1,
                        parentData: data2,
                        parentDataProperty: i1,
                        rootData,
                      })
                    ) {
                      vErrors =
                        vErrors === null
                          ? validate32.errors
                          : vErrors.concat(validate32.errors);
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
                  validate30.errors = [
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
                    validate30.errors = [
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
                      validate30.errors = [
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
                          validate30.errors = [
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
                            validate30.errors = [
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
export const validatePreview = validate36;
const schema42 = {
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
const schema43 = {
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
        (data.kind === undefined && (missing0 = 'kind')) ||
        (data.extension === undefined && (missing0 = 'extension')) ||
        (data.searchable === undefined && (missing0 = 'searchable')) ||
        (data.zoom === undefined && (missing0 = 'zoom')) ||
        (data.playback === undefined && (missing0 = 'playback')) ||
        (data.pages === undefined && (missing0 = 'pages'))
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
          if (!func2.call(schema42.properties, key0)) {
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
          if (data.error !== undefined) {
            let data0 = data.error;
            const _errs2 = errors;
            if (typeof data0 !== 'string' && data0 !== null) {
              validate36.errors = [
                {
                  instancePath: instancePath + '/error',
                  schemaPath: '#/properties/error/type',
                  keyword: 'type',
                  params: { type: schema42.properties.error.type },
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
                validate36.errors = [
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
                  validate36.errors = vErrors;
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
                      validate36.errors = [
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
                          validate36.errors = [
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
                        validate36.errors = [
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
                          validate36.errors = [
                            {
                              instancePath: instancePath + '/rows',
                              schemaPath: '#/properties/rows/type',
                              keyword: 'type',
                              params: { type: schema42.properties.rows.type },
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
                                      validate36.errors = [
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
                                  validate36.errors = [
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
                            validate36.errors = [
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
                              validate36.errors = [
                                {
                                  instancePath: instancePath + '/text',
                                  schemaPath: '#/properties/text/type',
                                  keyword: 'type',
                                  params: {
                                    type: schema42.properties.text.type,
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
                                validate36.errors = [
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
