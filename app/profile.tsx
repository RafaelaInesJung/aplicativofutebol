import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Image, ScrollView, Pressable, ActivityIndicator, Alert, useWindowDimensions, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';
import { AppHeader } from '../components/AppHeader';
import { useTheme } from '../context/ThemeContext';

import * as ImagePicker from 'expo-image-picker';

type ProfileStats = {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
    points_available: number;
    full_name: string;
    level: number;
    avatar_url?: string;
};

export default function ProfileScreen() {
    const { theme, colors } = useTheme();
    const { width } = useWindowDimensions();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Original data from DB
    const [dbProfile, setDbProfile] = useState<ProfileStats | null>(null);

    // Local editable state
    const [stats, setStats] = useState({
        pace: 0,
        shooting: 0,
        passing: 0,
        dribbling: 0,
        defending: 0,
        physical: 0,
    });
    const [pointsAvailable, setPointsAvailable] = useState(0);

    const checkAuthError = async (error: any) => {
        console.error('Auth Error Check:', error);
        if (error?.message?.includes('Refresh Token') || error?.message?.includes('Not Found') || error?.code === 'PGRST301') {
            await supabase.auth.signOut();
            router.replace('/');
            return true;
        }
        return false;
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    async function fetchProfile() {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return router.replace('/');

            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .single();

            if (error) throw error;

            if (data) {
                setDbProfile(data);
                setPointsAvailable(data.points_available);
                setStats({
                    pace: data.pace,
                    shooting: data.shooting,
                    passing: data.passing,
                    dribbling: data.dribbling,
                    defending: data.defending,
                    physical: data.physical,
                });
            }
        } catch (error: any) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro', error.message);
        } finally {
            setLoading(false);
        }
    }

    const handleStatChange = (stat: keyof typeof stats, increment: boolean) => {
        if (increment) {
            if (pointsAvailable > 0 && stats[stat] < 99) {
                setStats(prev => ({ ...prev, [stat]: prev[stat] + 1 }));
                setPointsAvailable(prev => prev - 1);
            }
        } else {
            if (stats[stat] > 0) {
                setStats(prev => ({ ...prev, [stat]: prev[stat] - 1 }));
                setPointsAvailable(prev => prev + 1);
            }
        }
    };

    async function saveChanges() {
        setSaving(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('No user');

            const { error } = await supabase
                .from('profiles')
                .update({
                    ...stats,
                    points_available: pointsAvailable
                })
                .eq('id', user.id);

            if (error) throw error;

            Alert.alert('Sucesso', 'Ficha atualizada!');
            // Update "DB" state to match local
            if (dbProfile) {
                setDbProfile({
                    ...dbProfile,
                    ...stats,
                    points_available: pointsAvailable
                });
            }

        } catch (error: any) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro ao salvar', error.message);
        } finally {
            setSaving(false);
        }
    }

    const pickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.5,
            });

            if (!result.canceled) {
                uploadAvatar(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert('Erro', 'Não foi possível selecionar a imagem.');
        }
    };

    const uploadAvatar = async (uri: string) => {
        setUploading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('No user');

            const response = await fetch(uri);
            const blob = await response.blob();
            const arrayBuffer = await new Response(blob).arrayBuffer();

            const fileName = `${user.id}/${Date.now()}.jpg`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, arrayBuffer, {
                    contentType: 'image/jpeg',
                    upsert: true
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', user.id);

            if (updateError) throw updateError;

            if (dbProfile) {
                setDbProfile({ ...dbProfile, avatar_url: publicUrl });
            }
            Alert.alert('Sucesso', 'Foto atualizada!');

        } catch (error: any) {
            if (await checkAuthError(error)) return;
            Alert.alert('Erro no Upload', 'Verifique se o bucket "avatars" existe no Supabase.\n' + (error.message || ''));
        } finally {
            setUploading(false);
        }
    };

    const deleteAccount = async () => {
        Alert.alert(
            'Excluir Conta',
            'Tem certeza? Esta ação não pode ser desfeita e seus dados serão perdidos.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'EXCLUIR',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const { data: { user } } = await supabase.auth.getUser();
                            if (!user) return;

                            // Delete Profile Row (Cascade should handle relations if configured, or manually delete)
                            const { error } = await supabase.from('profiles').delete().eq('id', user.id);
                            if (error) throw error;

                            await supabase.auth.signOut();
                            router.replace('/');
                        } catch (error: any) {
                            Alert.alert('Erro', 'Não foi possível excluir a conta. Contate o suporte.');
                        }
                    }
                }
            ]
        );
    };

    const hasChanges = dbProfile && (
        dbProfile.pace !== stats.pace ||
        dbProfile.shooting !== stats.shooting ||
        dbProfile.points_available !== pointsAvailable
        || JSON.stringify(stats) !== JSON.stringify({
            pace: dbProfile.pace,
            shooting: dbProfile.shooting,
            passing: dbProfile.passing,
            dribbling: dbProfile.dribbling,
            defending: dbProfile.defending,
            physical: dbProfile.physical
        })
    );

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color={Colors.brand.gold} style={{ marginTop: 50 }} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="PERFIL"
                    showBack={true}
                    showLogout={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>

                        {/* Profile Summary Hero */}
                        <View style={styles.heroSection}>
                            <View style={styles.avatarContainer}>
                                <Pressable onPress={pickImage} disabled={uploading}>
                                    <View style={styles.avatarOutline}>
                                        {dbProfile?.avatar_url ? (
                                            <Image
                                                source={{ uri: dbProfile.avatar_url }}
                                                style={styles.avatar}
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <View style={[styles.avatar, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#222' }]}>
                                                <Text style={{ fontSize: 40 }}>👤</Text>
                                            </View>
                                        )}
                                        {uploading && (
                                            <View style={styles.avatarOverlay}>
                                                <ActivityIndicator color={Colors.brand.gold} />
                                            </View>
                                        )}
                                        <View style={styles.editIconBadge}>
                                            <Text style={styles.editIconText}>📷</Text>
                                        </View>
                                    </View>
                                </Pressable>

                                <View style={styles.levelBadge}>
                                    <Text style={styles.levelText}>{dbProfile?.level || 1}</Text>
                                </View>
                            </View>
                            <View style={styles.heroInfo}>
                                <Text style={[
                                    styles.playerName,
                                    {
                                        color: colors.text,
                                        fontSize: width < 380 ? 24 : 32
                                    }
                                ]}>
                                    {dbProfile?.full_name || 'Jogador'}
                                </Text>
                                <View style={styles.tagRow}>
                                    <View style={styles.tagContainer}>
                                        <Text style={styles.playerTag}>ATACANTE</Text>
                                    </View>
                                    <Text style={[styles.memberSince, { color: colors.subText }]}>Nível {dbProfile?.level || 1}</Text>
                                </View>
                            </View>
                        </View>

                        {/* Main Stats Card */}
                        <View style={styles.card}>
                            <View style={styles.cardHeader}>
                                <Text style={styles.cardTitle}>ATRIBUTOS</Text>
                                <View style={[styles.pointsBadge, pointsAvailable === 0 && styles.pointsBadgeZero]}>
                                    <Text style={[styles.pointsAvailable, pointsAvailable === 0 && styles.pointsTextZero]}>
                                        {pointsAvailable} PTS
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.statsGrid}>
                                <StatControl
                                    label="RITMO"
                                    code="PAC"
                                    value={stats.pace}
                                    color={Colors.brand.gold}
                                    onPlus={() => handleStatChange('pace', true)}
                                    onMinus={() => handleStatChange('pace', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.pace > 0}
                                />
                                <StatControl
                                    label="CHUTE"
                                    code="SHO"
                                    value={stats.shooting}
                                    color={Colors.brand.green}
                                    onPlus={() => handleStatChange('shooting', true)}
                                    onMinus={() => handleStatChange('shooting', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.shooting > 0}
                                />
                                <StatControl
                                    label="PASSE"
                                    code="PAS"
                                    value={stats.passing}
                                    color="#e91e63"
                                    onPlus={() => handleStatChange('passing', true)}
                                    onMinus={() => handleStatChange('passing', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.passing > 0}
                                />
                                <StatControl
                                    label="DRIBLE"
                                    code="DRI"
                                    value={stats.dribbling}
                                    color="#9c27b0"
                                    onPlus={() => handleStatChange('dribbling', true)}
                                    onMinus={() => handleStatChange('dribbling', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.dribbling > 0}
                                />
                                <StatControl
                                    label="DEFESA"
                                    code="DEF"
                                    value={stats.defending}
                                    color="#4caf50"
                                    onPlus={() => handleStatChange('defending', true)}
                                    onMinus={() => handleStatChange('defending', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.defending > 0}
                                />
                                <StatControl
                                    label="FÍSICO"
                                    code="PHY"
                                    value={stats.physical}
                                    color="#2196f3"
                                    onPlus={() => handleStatChange('physical', true)}
                                    onMinus={() => handleStatChange('physical', false)}
                                    canPlus={pointsAvailable > 0}
                                    canMinus={stats.physical > 0}
                                />
                            </View>
                        </View>

                        {hasChanges && (
                            <Pressable
                                style={styles.saveButton}
                                onPress={saveChanges}
                                disabled={saving}
                            >
                                {saving ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <Text style={styles.saveButtonText}>SALVAR FICHA</Text>
                                )}
                            </Pressable>
                        )}

                        <Pressable
                            style={styles.deleteButton}
                            onPress={deleteAccount}
                        >
                            <Text style={styles.deleteButtonText}>Excluir Conta</Text>
                        </Pressable>

                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

function StatControl({ label, code, value, color, onPlus, onMinus, canPlus, canMinus }: any) {
    return (
        <View style={styles.statRow}>
            <View style={styles.statLabelArea}>
                <View style={[styles.statCodeBadge, { backgroundColor: color }]}>
                    <Text style={styles.statCode}>{code}</Text>
                </View>
                <Text style={styles.statName}>{label}</Text>
            </View>

            <View style={styles.controlsArea}>
                <Pressable onPress={onMinus} disabled={!canMinus} style={[styles.roundBtn, !canMinus && styles.disabledBtn]}>
                    <Text style={[styles.btnText, !canMinus && { color: 'rgba(255,255,255,0.2)' }]}>−</Text>
                </Pressable>

                <View style={styles.valueContainer}>
                    <Text style={[styles.statValueBig, { color: color }]}>{value}</Text>
                    <View style={[styles.valueProgressBar, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
                        <View style={[styles.valueProgressFill, { width: `${(value / 99) * 100}%`, backgroundColor: color }]} />
                    </View>
                </View>

                <Pressable onPress={onPlus} disabled={!canPlus} style={[styles.roundBtn, !canPlus && styles.disabledBtn]}>
                    <Text style={[styles.btnText, !canPlus && { color: 'rgba(255,255,255,0.2)' }]}>+</Text>
                </Pressable>
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        paddingBottom: 80,
        maxWidth: 800,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 40,
        gap: 24,
    },
    avatarContainer: {
        position: 'relative',
    },
    avatarOutline: {
        padding: 4,
        borderRadius: 60,
        borderWidth: 2,
        borderColor: 'rgba(255,215,0,0.3)',
    },
    avatar: {
        width: 110,
        height: 110,
        borderRadius: 55,
        borderWidth: 3,
        borderColor: Colors.brand.gold,
        backgroundColor: '#000',
    },
    levelBadge: {
        position: 'absolute',
        bottom: -5,
        right: -5,
        backgroundColor: Colors.brand.gold,
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: Colors.brand.purple,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 6,
    },
    levelText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 16,
    },
    heroInfo: {
        flex: 1,
    },
    playerName: {
        fontWeight: '900',
        marginBottom: 10,
        letterSpacing: -1,
    },
    tagRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    tagContainer: {
        backgroundColor: 'rgba(255,215,0,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.2)',
    },
    playerTag: {
        color: Colors.brand.gold,
        fontWeight: '900',
        fontSize: 11,
        letterSpacing: 1,
    },
    memberSince: {
        fontSize: 13,
        fontWeight: '700',
        opacity: 0.6,
    },
    card: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 24,
        padding: Platform.OS === 'web' ? 32 : 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.4,
        shadowRadius: 24,
        elevation: 10,
        marginBottom: 32,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '900',
        color: '#fff',
        letterSpacing: 2,
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.08)',
        marginBottom: 24,
    },
    pointsBadge: {
        backgroundColor: Colors.brand.gold,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    pointsBadgeZero: {
        backgroundColor: 'rgba(255,255,255,0.1)',
        shadowOpacity: 0,
    },
    pointsAvailable: {
        fontSize: 13,
        fontWeight: '900',
        color: '#000',
        letterSpacing: 1,
    },
    pointsTextZero: {
        color: '#aaa',
    },
    statsGrid: {
        gap: 14,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(0,0,0,0.2)',
        padding: 14,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    statLabelArea: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        width: 100,
    },
    statCodeBadge: {
        width: 42,
        height: 24,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statCode: {
        color: '#fff',
        fontWeight: '900',
        fontSize: 10,
    },
    statName: {
        color: '#fff',
        fontWeight: '800',
        fontSize: 14,
    },
    controlsArea: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        justifyContent: 'flex-end',
    },
    valueContainer: {
        flex: 1,
        maxWidth: 120,
        alignItems: 'center',
    },
    valueProgressBar: {
        height: 4,
        width: '100%',
        borderRadius: 2,
        marginTop: 6,
        overflow: 'hidden',
    },
    valueProgressFill: {
        height: '100%',
        borderRadius: 2,
    },
    roundBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    disabledBtn: {
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderColor: 'rgba(255,254,255,0.05)',
    },
    btnText: {
        fontWeight: '900',
        fontSize: 20,
        color: '#fff',
        marginTop: -2,
    },
    statValueBig: {
        fontSize: 22,
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: -1,
    },
    saveButton: {
        backgroundColor: Colors.brand.gold,
        paddingVertical: 20,
        borderRadius: 20,
        alignItems: 'center',
        marginBottom: 32,
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
        elevation: 8,
    },
    saveButtonText: {
        color: '#000',
        fontWeight: '900',
        fontSize: 18,
        letterSpacing: 2,
    },
    avatarOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 55,
    },
    editIconBadge: {
        position: 'absolute',
        top: 2,
        right: 2,
        backgroundColor: 'rgba(0,0,0,0.7)',
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    editIconText: {
        fontSize: 14,
    },
    deleteButton: {
        padding: 20,
        alignItems: 'center',
        marginBottom: 40,
    },
    deleteButtonText: {
        color: '#ef4444',
        fontWeight: '900',
        fontSize: 14,
        letterSpacing: 1,
        textTransform: 'uppercase',
        opacity: 0.8,
    }
});
