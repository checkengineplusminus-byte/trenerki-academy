import React from 'react';
import {Text} from 'react-native';
const {courseRelease}=require('../public/academy/course-share.js');

export default function CourseReleaseNotice({slug}:{slug:string}){
 const release=courseRelease(slug);
 if(!release)return null;
 return <Text testID="course-release-notice" style={{color:'#43566B',fontSize:14,lineHeight:22}}>{release.body}</Text>;
}
